// Read-only data for the /films and /years browsing pages.
import { queryCached as query } from "@/lib/db";
import { getYearRanks, RANK_ONLY_FIRST, RANK_ONLY_LAST } from "@/lib/year-rank";

export interface BrowseFilm {
  id: number; title: string; original: string | null; year: number; grade: string | null; directors: string[];
  noms: number; wins: number; considering: boolean; unseen: boolean;
  /** 2012–2014 only, when no grades were recorded */ rank: number | null;
}

/** Every film with something of Rich's own on it (a grade, a nomination, or a consideration), plus those he has yet to see. */
export async function loadBrowseFilms(): Promise<BrowseFilm[]> {
  const rankYears = Array.from({ length: RANK_ONLY_LAST - RANK_ONLY_FIRST + 1 }, (_, i) => RANK_ONLY_FIRST + i);
  const [res, ...ranks] = await Promise.all([
    query(`
      with rp as (
        select n.film_id, count(distinct n.nomination_id)::int noms, count(distinct n.nomination_id) filter (where n.win)::int wins
        from nominations n join ceremonies c using (ceremony_id) join awards a on a.award_id = c.award_id
        join organizations o on o.organization_id = a.organization_id
        where o.short_name = 'Rich Picks' and n.film_id is not null group by 1),
      open as (
        select distinct k.film_id from considerations k where not exists (
          select 1 from nominations n join ceremonies c using (ceremony_id) join awards a on a.award_id = c.award_id
          join organizations o on o.organization_id = a.organization_id where o.short_name = 'Rich Picks' and c.year = k.year)),
      dir as (
        select fc.film_id, json_agg(p.name order by p.person_id) names from film_crew fc join people p using (person_id)
        where fc.crew_role = 'Director' group by 1)
      select f.film_id id, f.title, nullif(f.original_title, f.title) original, f.release_year as year, nullif(r.grade, '') grade,
        coalesce(dir.names, '[]'::json) directors, coalesce(rp.noms, 0) noms, coalesce(rp.wins, 0) wins,
        open.film_id is not null considering,
        (nullif(r.grade, '') is null and exists (select 1 from unseen_films u where u.film_id = f.film_id)) unseen
      from films f left join reviews r using (film_id) left join rp using (film_id) left join open using (film_id) left join dir using (film_id)
      where nullif(r.grade, '') is not null or rp.film_id is not null
        or exists (select 1 from considerations k where k.film_id = f.film_id)
        or exists (select 1 from unseen_films u where u.film_id = f.film_id)
      order by f.release_year desc, f.title`),
    ...rankYears.map(y => getYearRanks(y)),
  ]);
  return (res.rows as any[]).map(f => ({ ...f, rank: f.grade ? null : ranks[f.year - RANK_ONLY_FIRST]?.get(f.id)?.rank ?? null }));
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
