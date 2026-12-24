// What a film, person, or year page needs before anything is drawn: whether the page exists, and its title.
// Each page's layout checks this. A layout sits above the page's loading placeholder, so a missing page can still
// answer 404; once the placeholder has been sent the answer is fixed at 200.
import { cache } from "react";
import { queryCached as query } from "@/lib/db";
import { filmsData } from "@/lib/films-data";
import { getConsiderationYears, getUpcomingAnticipatedYears, getYearsWithDBReviews, personDisplayName } from "@/lib/awards";

/** A database id from the address, or null for anything else ("abc", "12x", a number too long to be one). */
export const pageId = (raw: string): number | null => /^[1-9]\d{0,8}$/.test(raw) ? Number(raw) : null;

export interface FilmHead { title: string; year: number | null; unverified: boolean; graded: boolean; reviewed: boolean }
export const getFilmHead = cache(async (raw: string): Promise<FilmHead | null> => {
  const id = pageId(raw);
  if (!id) return null;
  const { rows } = await query(`SELECT f.title, f.release_year AS year, f.added_by IS NOT NULL AND f.wikipedia_url IS NULL AS unverified,
      coalesce(r.grade, '') <> '' AS graded, coalesce(trim(r.review_text), '') <> '' AS reviewed
    FROM films f LEFT JOIN reviews r USING (film_id) WHERE f.film_id = $1`, [id]);
  return rows[0] ?? null;
});

export const getPersonHead = cache(async (raw: string): Promise<{ name: string } | null> => {
  const id = pageId(raw);
  if (!id) return null;
  const { rows } = await query(`SELECT name, nickname FROM people WHERE person_id = $1`, [id]);
  return rows[0] ? { name: personDisplayName(rows[0]) } : null;
});

/** Every year that has a page, newest first. */
export const getPageYears = cache(async (): Promise<number[]> => {
  const [reviewed, ceremonies, considered, upcoming] = await Promise.all([
    getYearsWithDBReviews(),
    query(`SELECT DISTINCT year FROM ceremonies ORDER BY year`),
    getConsiderationYears(),
    getUpcomingAnticipatedYears(),
  ]);
  const recorded = filmsData.map(f => parseInt(String(f.year), 10)).filter(y => y > 1900);
  return [...new Set<number>([...recorded, ...reviewed, ...ceremonies.rows.map((r: any) => r.year as number), ...considered, ...upcoming])].sort((a, b) => b - a);
});
