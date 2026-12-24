/**
 * For films with an undivided screenplay nomination (Globes etc.) that Rich's picks and the split-category
 * awards can't place, read the film's Wikipedia infobox: a filled-in "Based on" field stores the film as
 * adapted (basis 'wikipedia'). Nothing else is stored; an empty field proves nothing.
 * Usage: npx tsx --env-file=.env.local scripts/backfill-screenplay-source.ts [--apply]
 */
import { query } from '../lib/db';
import { fetchWikitext } from '../lib/wikipedia-crew';
import { recordBasedOn, basedOnValue } from '../lib/enrich-film';
import { RESOLVE_SQL, RP_ORIGINAL, RP_ADAPTED, resolveRow } from '../lib/screenplay-source';

const apply = process.argv.includes('--apply');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

(async () => {
  const undivided = (await query(`
    SELECT m.other_canonical_id AS id FROM category_mappings m
    JOIN canonical_categories rp ON rp.canonical_category_id = m.rp_canonical_id
    JOIN organizations o ON o.organization_id = rp.organization_id
    WHERE o.short_name = 'Rich Picks' AND m.match_type = 'exact' AND rp.name IN ($1, $2)
    GROUP BY 1 HAVING count(DISTINCT rp.name) = 2`, [RP_ORIGINAL, RP_ADAPTED])).rows.map((r: any) => r.id);
  const films = (await query(`
    SELECT DISTINCT f.film_id, f.title, f.release_year, f.wikipedia_url
    FROM nominations n JOIN category_canonical_map ccm USING (category_id) JOIN films f USING (film_id)
    WHERE ccm.canonical_category_id = ANY($1::int[])`, [undivided])).rows;
  const resolved = new Set((await query(RESOLVE_SQL, [films.map((f: any) => f.film_id), RP_ORIGINAL, RP_ADAPTED])).rows
    .filter((r: any) => resolveRow(r)).map((r: any) => r.film_id));
  const todo = films.filter((f: any) => !resolved.has(f.film_id) && f.wikipedia_url);
  console.log(`${films.length} films, ${resolved.size} already placed, ${todo.length} to check on Wikipedia (${apply ? 'apply' : 'dry run'})`);

  let adapted = 0, none = 0, failed = 0;
  for (const f of todo) {
    const page = decodeURIComponent(f.wikipedia_url.split('/wiki/')[1] ?? '').replace(/_/g, ' ');
    let wt: string | null = null;
    for (let attempt = 0; attempt < 4 && wt === null; attempt++) {
      try { wt = await fetchWikitext(page); if (wt === null) break; }
      catch { await sleep(30000 * (attempt + 1)); }
    }
    if (!wt) { failed++; console.log(`  ? ${f.title} (${f.release_year}): page not read`); await sleep(1500); continue; }
    const basedOn = basedOnValue(wt);
    if (basedOn) {
      adapted++;
      if (apply) await recordBasedOn(f.film_id, wt);
      console.log(`  A ${f.title} (${f.release_year}): ${basedOn.replace(/\s+/g, ' ').slice(0, 70)}`);
    } else none++;
    await sleep(1500);
  }
  console.log(`adapted (Based on): ${adapted}, no Based on field: ${none}, not read: ${failed}`);
  process.exit(0);
})();
