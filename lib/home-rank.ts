// The year's Top 10 as the homepage ranks it: grade, then Rich Picks wins, then nominations.
// Shared by the server (to load the hero tickets) and the year lens (to draw the list), so both agree.

const GV: Record<string, number> = { "A+": 15, A: 14, "A-": 13, "B+": 12, B: 11, "B-": 10, "C+": 9, C: 8, "C-": 7, "D+": 6, D: 5, "D-": 4, "F+": 3, F: 2, "F-": 1 };
export const gv = (g: string) => !g || g === "-" ? 0 : g.includes("//") ? g.split("//").reduce((s, p) => s + (GV[p.trim()] || 0), 0) / 2 : GV[g.trim()] || 0;

export type TopItem = { key: string | number; film: string; filmId: number | null; grade: string; wins: number; noms: number; rank: number };
export type RankInput = {
  rawFilmsData: any[];
  dbStats: Record<number, Record<string, { wins: number; noms: number }>>;
  filmIdMap: Record<string, number>;
  dbFilmsData: Array<{ release_year: number; title: string; grade: string; film_id: number }>;
};

export function rankYear(year: number, { rawFilmsData, dbStats, filmIdMap, dbFilmsData }: RankInput, limit = 10): TopItem[] {
  const stat = (t: string) => dbStats[year]?.[t] || { wins: 0, noms: 0 };
  const st = rawFilmsData.filter(f => String(f.year).trim() === String(year));
  const src = st.length
    ? st.map(f => ({ key: f.id, film: f.title, filmId: filmIdMap[`${year}|${f.title.toLowerCase()}`] ?? null, grade: f.grade || "-", ...stat(f.title) }))
    : dbFilmsData.filter(f => f.release_year === year).map(f => ({ key: f.film_id, film: f.title, filmId: f.film_id, grade: f.grade || "-", ...stat(f.title) }));
  return src.sort((a, b) => gv(b.grade) - gv(a.grade) || b.wins - a.wins || b.noms - a.noms).slice(0, limit).map((x, i) => ({ ...x, rank: i + 1 }));
}

/** Credits and a short quote from the review (with its titles in italics), for drawing a film as a ticket. */
export type QuotePart = { text: string; italic?: boolean };
export type TicketInfo = { directors: string[]; writers: string[]; quote: QuotePart[] | null; consideredIn?: string[] };
