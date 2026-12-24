import YearLens from "@/components/home/YearLens";
import { loadLens, loadTickets } from "@/lib/home-data";
import { rankYear, measureYear, type TopItem, type YearMeasures } from "@/lib/home-rank";

export const revalidate = 3600;

export default async function Page() {
  // The full record stays on the server: the browser gets each year's Top 10 and measures, not every film
  const { rawFilmsData, dbStats, considerationsByYear, filmIdMap, dbFilmsData, ...rest } = await loadLens();
  const record = { rawFilmsData, dbStats, considerationsByYear, filmIdMap, dbFilmsData };
  const topTens: Record<number, TopItem[]> = {}, measures: Record<number, YearMeasures> = {};
  for (const { yr } of rest.summaries) {
    topTens[yr] = rankYear(yr, record).map(({ key, film, filmId, grade, wins, noms, rank }) => ({ key, film, filmId, grade, wins, noms, rank }));
    measures[yr] = measureYear(yr, record);
  }
  const year = rest.anticipationYear;
  // Ticket credits and quotes for the films drawn as tickets: this year's Top 10 (the hero cycles
  // through them), every year's Best Picture, and last year's leader while its winner is unnamed
  const ids = new Set<number>();
  for (const t of topTens[year]) if (t.filmId) ids.add(t.filmId);
  const prevLeader = topTens[year - 1]?.[0];
  if (prevLeader?.filmId) ids.add(prevLeader.filmId);
  for (const s of rest.summaries) if (s.rp_bp_id) ids.add(s.rp_bp_id);
  const tickets = await loadTickets([...ids], year);
  return <YearLens {...rest} topTens={topTens} measures={measures} tickets={tickets} />;
}
