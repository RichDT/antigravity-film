import { query } from '@/lib/db';
import { OTHER_NAMES } from '@/lib/person-lookup';

/**
 * Matching imported films to ours: by normalised title (main, original, or any alternate title), then year
 * within one (export years and our U.S. release years often differ by one), then director to break ties.
 * The whole title index is small (~12k films), so it's loaded once per server instance and kept briefly.
 */

export const normTitle = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

type Entry = { id: number; year: number | null; noms: number };
let index: { at: number; byTitle: Map<string, Entry[]> } | null = null;
const TTL = 10 * 60 * 1000;

async function loadIndex() {
  if (index && Date.now() - index.at < TTL) return index.byTitle;
  const [films, alts] = await Promise.all([
    query(`SELECT f.film_id, f.title, f.original_title, f.release_year, coalesce(n.c, 0)::int AS noms
           FROM films f LEFT JOIN (SELECT film_id, count(*) AS c FROM nominations GROUP BY film_id) n USING (film_id)`),
    query(`SELECT film_id, title FROM film_titles`),
  ]);
  const byTitle = new Map<string, Entry[]>();
  const byId = new Map<number, Entry>();
  const add = (title: string | null, e: Entry) => {
    if (!title) return;
    const k = normTitle(title);
    if (!k) return;
    const list = byTitle.get(k) ?? [];
    if (!list.some(x => x.id === e.id)) list.push(e);
    byTitle.set(k, list);
  };
  for (const r of films.rows) {
    const e = { id: r.film_id, year: r.release_year, noms: r.noms };
    byId.set(e.id, e);
    add(r.title, e); add(r.original_title, e);
  }
  for (const r of alts.rows) { const e = byId.get(r.film_id); if (e) add(r.title, e); }
  index = { at: Date.now(), byTitle };
  return byTitle;
}

/** Remember films the importer just created, so later batches (and other members) match them. */
export function rememberFilm(id: number, title: string, year: number | null) {
  if (!index) return;
  const k = normTitle(title);
  index.byTitle.set(k, [...(index.byTitle.get(k) ?? []), { id, year, noms: 0 }]);
}

export interface MatchInput { title: string; originalTitle?: string; year: number | null; directors: string[] }

/** Returns our film_id for each input, or null when we don't have the film. */
export async function matchFilms(items: MatchInput[]): Promise<(number | null)[]> {
  const byTitle = await loadIndex();
  const pending: { i: number; cands: Entry[] }[] = [];
  const out: (number | null)[] = items.map((it, i) => {
    const seen = new Set<number>();
    const cands = [...(byTitle.get(normTitle(it.title)) ?? []), ...(it.originalTitle ? byTitle.get(normTitle(it.originalTitle)) ?? [] : [])]
      .filter(c => !seen.has(c.id) && seen.add(c.id))
      .filter(c => it.year == null || c.year == null || Math.abs(c.year - it.year) <= 1);
    if (!cands.length) return null;
    const score = (c: Entry) => (it.year != null && c.year === it.year ? 3 : it.year != null && c.year != null ? 2 : 1);
    const best = Math.max(...cands.map(score));
    const top = cands.filter(c => score(c) === best);
    if (top.length > 1 && it.directors.length) pending.push({ i, cands: top });
    return top.sort((a, b) => b.noms - a.noms)[0].id;
  });

  // Same title and year for more than one of our films: let the director decide
  if (pending.length) {
    const ids = [...new Set(pending.flatMap(p => p.cands.map(c => c.id)))];
    const { rows } = await query(
      `SELECT fc.film_id, lower(p.name) AS name FROM film_crew fc JOIN people p USING (person_id)
       WHERE fc.film_id = ANY($1) AND fc.crew_role = 'Director'
       UNION
       SELECT n.film_id, lower(p.name) FROM nominations n JOIN categories c USING (category_id)
       JOIN nomination_people np USING (nomination_id) JOIN people p USING (person_id)
       WHERE n.film_id = ANY($1) AND c.name IN ('Directing', 'Director')
       UNION
       SELECT fc.film_id, o.lname FROM film_crew fc JOIN (${OTHER_NAMES}) o USING (person_id)
       WHERE fc.film_id = ANY($1) AND fc.crew_role = 'Director'`, [ids]);
    const dirs = new Map<number, Set<string>>();
    for (const r of rows) dirs.set(r.film_id, (dirs.get(r.film_id) ?? new Set()).add(normTitle(r.name)));
    for (const p of pending) {
      const want = items[p.i].directors.map(normTitle);
      const hit = p.cands.find(c => want.some(d => dirs.get(c.id)?.has(d)));
      if (hit) out[p.i] = hit.id;
    }
  }
  return out;
}
