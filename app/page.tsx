import YearLens from "@/components/home/YearLens";
import { loadLens, loadTickets } from "@/lib/home-data";
import { rankYear } from "@/lib/home-rank";

export const revalidate = 3600;

export default async function Page() {
  const data = await loadLens();
  const year = data.anticipationYear;
  // Ticket credits and quotes for the films drawn as tickets: this year's Top 10 (the hero cycles
  // through them), every year's Best Picture, and last year's leader while its winner is unnamed
  const ids = new Set<number>();
  for (const t of rankYear(year, data)) if (t.filmId) ids.add(t.filmId);
  const prevLeader = rankYear(year - 1, data, 1)[0];
  if (prevLeader?.filmId) ids.add(prevLeader.filmId);
  for (const s of data.summaries) if (s.rp_bp_id) ids.add(s.rp_bp_id);
  const tickets = await loadTickets([...ids], year);
  return <YearLens {...data} tickets={tickets} />;
}
