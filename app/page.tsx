import YearLens from "@/components/home/YearLens";
import { HeroTicket, type HeroFilm } from "@/components/home/HeroTicket";
import { loadLens } from "@/lib/home-data";
import { queryCached as query } from "@/lib/db";
import { getGradeValue } from "@/lib/awards";

export const revalidate = 3600;

/** This year's No. 1 so far, ranked like the year's Top 10 (grade, then Rich Picks wins, then nominations). */
async function loadHero(data: Awaited<ReturnType<typeof loadLens>>): Promise<HeroFilm | null> {
  const year = data.anticipationYear;
  const stat = (t: string) => data.dbStats[year]?.[t] || { wins: 0, noms: 0 };
  const ranked = data.dbFilmsData
    .filter(f => f.release_year === year && f.grade)
    .map(f => ({ ...f, ...stat(f.title) }))
    .sort((a, b) => getGradeValue(b.grade) - getGradeValue(a.grade) || b.wins - a.wins || b.noms - a.noms);
  const top = ranked[0];
  if (!top) return null;
  const [crew, review] = await Promise.all([
    query(`SELECT p.name, fc.crew_role FROM film_crew fc JOIN people p USING (person_id)
           WHERE fc.film_id = $1 AND fc.crew_role IN ('Director', 'Writer') ORDER BY fc.crew_role, p.person_id`, [top.film_id]),
    query(`SELECT review_text FROM reviews WHERE film_id = $1`, [top.film_id]),
  ]);
  const text: string = (review.rows[0]?.review_text || "").replace(/\*([^*]+)\*/g, "$1").replace(/\s+/g, " ").trim();
  const quote = text ? (text.length > 220 ? text.slice(0, 220).replace(/\s\S*$/, "") + "…" : text) : null;
  const stats = top.wins ? `${top.wins} ${top.wins === 1 ? "win" : "wins"} · ${top.noms} ${top.noms === 1 ? "nomination" : "nominations"}`
    : top.noms ? `${top.noms} ${top.noms === 1 ? "nomination" : "nominations"}` : null;
  return {
    filmId: top.film_id, title: top.title, year, grade: top.grade, rank: 1,
    directors: crew.rows.filter((r: any) => r.crew_role === "Director").map((r: any) => r.name),
    writers: crew.rows.filter((r: any) => r.crew_role === "Writer").map((r: any) => r.name),
    quote, hasReview: !!text, stats,
  };
}

export default async function Page() {
  const data = await loadLens();
  const hero = await loadHero(data);
  return <YearLens {...data} hero={hero ? <HeroTicket f={hero} /> : null} />;
}
