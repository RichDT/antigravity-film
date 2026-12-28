// Every film's rank within its year, for film tickets, share cards, search, and the year pages.
// Few films from 2012–2014 have grades, so tickets for the others show this rank where the grade would go.
import { queryCached as query } from "@/lib/db";
import { getAllRichPicksStats, getConsiderationsByYear } from "@/lib/awards";
import { filmsData } from "@/lib/films-data";
import { rankYear, type TopItem } from "@/lib/home-rank";

/** Years with few grades on record (inclusive): their ungraded films' tickets show the film's rank in its year instead. */
export const RANK_ONLY_FIRST = 2012;
export const RANK_ONLY_LAST = 2014;
export const isRankOnlyYear = (year: number) => year >= RANK_ONLY_FIRST && year <= RANK_ONLY_LAST;

/** All of a year's ranked films, in order (the rule is rankFilms in lib/home-rank.ts). */
export async function getRankedYear(year: number): Promise<TopItem[]> {
  const [dbStats, considerationsByYear, films] = await Promise.all([
    getAllRichPicksStats(),
    getConsiderationsByYear(),
    query(`SELECT f.film_id, f.title, f.release_year, nullif(r.grade, '') AS grade
           FROM films f LEFT JOIN reviews r USING (film_id) WHERE f.release_year = $1`, [year]),
  ]);
  const filmIdMap = Object.fromEntries(films.rows.map((f: any) => [`${year}|${String(f.title).toLowerCase()}`, f.film_id]));
  return rankYear(year, { rawFilmsData: filmsData as any[], dbStats, considerationsByYear, filmIdMap, dbFilmsData: films.rows.filter((f: any) => f.grade) }, Infinity);
}

/** film_id → { rank, of } for every ranked film of a year. */
export async function getYearRanks(year: number): Promise<Map<number, { rank: number; of: number }>> {
  const films = await getRankedYear(year);
  return new Map(films.filter(f => f.filmId).map(f => [f.filmId!, { rank: f.rank, of: films.length }]));
}
