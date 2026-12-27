// Read-only data for the /search filters and the /years page.
import { queryCached as query } from "@/lib/db";
import { OTHER_NAMES } from "@/lib/person-lookup";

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

/**
 * The people behind three of those groups, as rows of (person_id, film_id). The other two, graded and to see,
 * are about films alone. Considerations hold names rather than people, so they're matched as the year page does:
 * by name, else by the film's crew in that job, and by its producers in the film categories.
 */
const OPEN = `considerations k join categories cat using (category_id) where k.year not in (select c.year ${RICH_NOM})`;
const RICH_NOM_PEOPLE = `select np.person_id, n.film_id ${RICH_NOM.replace("where", "join nomination_people np on np.nomination_id = n.nomination_id where")}`;
export const PEOPLE_SQL: Partial<Record<Show, string>> = {
  won: `${RICH_NOM_PEOPLE} and n.win`,
  nominated: RICH_NOM_PEOPLE,
  considering: `
    select p.person_id, k.film_id
      from (select k.*, cat.name as category from ${OPEN} and k.detail is not null) k
      join (select name, min(person_id) as person_id from (select lower(name) as name, person_id from people union all select lname, person_id from (${OTHER_NAMES}) o) a group by 1) p on p.name = lower(k.detail)
    union
    select fc.person_id, k.film_id
      from (select k.*, cat.name as category from ${OPEN}) k join film_crew fc on fc.film_id = k.film_id
      where (k.detail is null and (k.category, fc.crew_role) in (('Directing', 'Director'), ('Editing', 'Editor'), ('Cinematography', 'Cinematographer'),
              ('Original Score', 'Composer'), ('Screenplay (Original)', 'Writer'), ('Screenplay (Adapted)', 'Writer'), ('Costuming', 'Costume Designer'), ('Make-Up & Hairstyling', 'Make-Up Artist')))
         or (fc.crew_role = 'Producer' and k.category in ('Animated Feature', 'Animated Short', 'Documentary', 'International Feature', 'Live-Action Feature', 'Live-Action Short'))`,
};

/** How many films (and, where the filter covers them, people) each filter holds, and the years there are to choose from. */
export async function loadSearchFilters(): Promise<{ counts: Record<Show, number>; years: number[] }> {
  const [counts, people, years] = await Promise.all([
    query(`select ${Object.entries(SHOW_SQL).map(([k, sql]) => `count(*) filter (where ${sql})::int as ${k}`).join(", ")} from films f left join reviews r using (film_id)`),
    query(`select ${Object.entries(PEOPLE_SQL).map(([k, sql]) => `(select count(distinct x.person_id)::int from (${sql}) x) as ${k}`).join(", ")}`),
    query(`select distinct release_year y from films where release_year is not null order by 1 desc`),
  ]);
  const total = { ...counts.rows[0] } as Record<Show, number>;
  for (const [k, n] of Object.entries(people.rows[0] ?? {})) total[k as Show] += n as number;
  return { counts: total, years: years.rows.map((r: any) => r.y) };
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
