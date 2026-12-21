// A film's rank within its year: the order the year page's Top 10 uses, extended to every film of the year.
// Rich has no grades on record for 2012–2014, so tickets for those years show this rank where the grade would go.
import { queryCached as query } from "@/lib/db";
import { getAllRichPicksStats, getFilmIdMap, getGradeValue } from "@/lib/awards";
import { filmsData as filmsRawData } from "@/lib/films-data";

/** Years with no grades on record (inclusive): their tickets show the film's rank in its year instead. */
export const RANK_ONLY_FIRST = 2012;
export const RANK_ONLY_LAST = 2014;
export const isRankOnlyYear = (year: number) => year >= RANK_ONLY_FIRST && year <= RANK_ONLY_LAST;

export type RankableFilm = { film: string; grade: string; wins: number; noms: number };

/** The Top 10 order: grade when the year has grades; otherwise Rich Picks feature tier (won 2 › nominated 1);
 *  then Rich Picks wins, then nominations. `tier` is keyed by lowercased title. */
export function compareYearFilms(a: RankableFilm, b: RankableFilm, hasGrades: boolean, tier: Map<string, number>): number {
  const valA = getGradeValue(a.grade);
  const valB = getGradeValue(b.grade);
  if (hasGrades && valB !== valA) return valB - valA;
  if (!hasGrades) {
    const tierA = tier.get(a.film.toLowerCase()) ?? 0;
    const tierB = tier.get(b.film.toLowerCase()) ?? 0;
    if (tierB !== tierA) return tierB - tierA;
  }
  if (b.wins !== a.wins) return b.wins - a.wins;
  return b.noms - a.noms;
}

/** Rich Picks feature-category tier per title for a year: 2 winner, 1 nominee. */
export async function featureTierMap(year: number): Promise<Map<string, number>> {
  const res = await query(
    `SELECT DISTINCT f.title, bool_or(n.win) AS is_winner
     FROM nominations n
     JOIN films f ON f.film_id = n.film_id
     JOIN ceremonies cer ON cer.ceremony_id = n.ceremony_id
     JOIN awards aw ON aw.award_id = cer.award_id
     JOIN organizations o ON o.organization_id = aw.organization_id
     JOIN categories cat ON cat.category_id = n.category_id
     WHERE o.short_name = 'Rich Picks'
       AND cer.year = $1
       AND cat.name IN ('Live-Action Feature','International Feature','Animated Feature','Documentary')
     GROUP BY f.title`,
    [year]
  );
  const tier = new Map<string, number>();
  for (const row of res.rows) {
    const key = (row.title as string).toLowerCase();
    tier.set(key, row.is_winner ? 2 : Math.max(tier.get(key) ?? 0, 1));
  }
  return tier;
}

/** film_id → { rank, of } for every film of a year that has a static (films.json) list, ranked as the year page does. */
export async function getYearRanks(year: number): Promise<Map<number, { rank: number; of: number }>> {
  const [stats, idMap, tier, gradesRes] = await Promise.all([
    getAllRichPicksStats(),
    getFilmIdMap(),
    featureTierMap(year),
    query(`SELECT f.title, r.grade FROM reviews r JOIN films f ON f.film_id = r.film_id WHERE f.release_year = $1 AND r.grade IS NOT NULL AND r.grade != ''`, [year]),
  ]);
  const dbGrade = new Map<string, string>(gradesRes.rows.map((r: any) => [String(r.title).toLowerCase(), r.grade]));
  const films = (filmsRawData as any[])
    .filter(f => parseInt(f.year, 10) === year)
    .map(f => {
      const s = stats[year]?.[f.title] || { wins: 0, noms: 0 };
      return { film: f.title as string, grade: dbGrade.get(String(f.title).toLowerCase()) || f.grade || "", wins: s.wins, noms: s.noms };
    });
  const hasGrades = films.some(f => getGradeValue(f.grade) > 0);
  films.sort((a, b) => compareYearFilms(a, b, hasGrades, tier));
  const out = new Map<number, { rank: number; of: number }>();
  films.forEach((f, i) => {
    const id = idMap[`${year}|${f.film.toLowerCase()}`];
    if (id && !out.has(id)) out.set(id, { rank: i + 1, of: films.length });
  });
  return out;
}
