// Read-only data for the /search filters and the /years page.
import { queryCached as query } from "@/lib/db";

/** SQL conditions on a film `f` (with its review joined as `r`) for each of Rich's groups of films. */
const RICH_NOM = `from nominations n join ceremonies c using (ceremony_id) join awards a on a.award_id = c.award_id
  join organizations o on o.organization_id = a.organization_id where o.short_name = 'Rich Picks'`;
export const SHOW_SQL = {
  graded: `coalesce(r.grade, '') <> ''`,
  won: `f.film_id in (select n.film_id ${RICH_NOM} and n.win)`,
  nominated: `f.film_id in (select n.film_id ${RICH_NOM})`,
  // under consideration only until that year's nominees are named
  considering: `f.film_id in (select k.film_id from considerations k where k.year not in (select c.year ${RICH_NOM}))`,
  unseen: `(coalesce(r.grade, '') = '' and f.film_id in (select film_id from unseen_films))`,
} as const;
export type Show = keyof typeof SHOW_SQL;

/** How many films each filter holds, and the years there are to choose from. */
export async function loadSearchFilters(): Promise<{ counts: Record<Show, number>; years: number[] }> {
  const [counts, years] = await Promise.all([
    query(`select ${Object.entries(SHOW_SQL).map(([k, sql]) => `count(*) filter (where ${sql})::int as ${k}`).join(", ")} from films f left join reviews r using (film_id)`),
    query(`select distinct release_year y from films where release_year is not null order by 1 desc`),
  ]);
  return { counts: counts.rows[0], years: years.rows.map((r: any) => r.y) };
}

export interface TopPick { yr: number; title: string; film_id: number; orgs: string[] }

/** Each year's top film from Rich (every winner, if he named more than one). */
export async function loadRichTopPicks(): Promise<TopPick[]> {
  const res = await query(`
    select distinct c.year yr, f.title, f.film_id from nominations n join ceremonies c using (ceremony_id) join awards a on a.award_id = c.award_id
    join organizations o on o.organization_id = a.organization_id join categories cat on cat.category_id = n.category_id
    join films f on f.film_id = n.film_id
    where o.short_name = 'Rich Picks' and n.win and cat.name = 'Live-Action Feature' order by 1 desc, 2`);
  return (res.rows as any[]).map(r => ({ ...r, orgs: [] }));
}
