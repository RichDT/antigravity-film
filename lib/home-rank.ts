// The one order for films within a year, used by the homepage, year pages, film tickets, and share cards.
// Grade first (in years without grades, the Rich Picks feature tier: won 2 › nominated 1), then Rich Picks wins,
// then nominations, then the number of considerations. Films still level after that are true ties: they share a
// number and the numbers after them are skipped (6, 6, 8).

const GV: Record<string, number> = { "A+": 15, A: 14, "A-": 13, "B+": 12, B: 11, "B-": 10, "C+": 9, C: 8, "C-": 7, "D+": 6, D: 5, "D-": 4, "F+": 3, F: 2, "F-": 1 };
export const gv = (g: string) => !g || g === "-" ? 0 : g.includes("//") ? g.split("//").reduce((s, p) => s + (GV[p.trim()] || 0), 0) / 2 : GV[g.trim()] || 0;

/** The first Rich Picks year. */
export const RP_START = 2005;

export type Rankable = { film: string; grade: string; wins: number; noms: number; tier: number; consid: number };

/** Sorted, ranked films. A limit of 10 keeps every film ranked 10 or better, so a tie at No. 10 can give more than ten. */
export function rankFilms<T extends Rankable>(films: T[], limit = Infinity): (T & { rank: number })[] {
  const hasGrades = films.some(f => gv(f.grade) > 0);
  const order = (a: T, b: T) =>
    (hasGrades ? gv(b.grade) - gv(a.grade) : b.tier - a.tier) || b.wins - a.wins || b.noms - a.noms || b.consid - a.consid;
  const out: (T & { rank: number })[] = [];
  // tied films are listed alphabetically
  for (const [i, f] of [...films].sort((a, b) => order(a, b) || a.film.localeCompare(b.film)).entries()) {
    const prev = out[i - 1];
    out.push({ ...f, rank: prev && order(prev, f) === 0 ? prev.rank : i + 1 });
  }
  return out.filter(f => f.rank <= limit);
}

export type YearStats = Record<number, Record<string, { wins: number; noms: number; tier: number }>>;
/** year → title (lowercase) → number of categories the film is under consideration in */
export type ConsiderationsByYear = Record<number, Record<string, number>>;

export type TopItem = { key: string | number; film: string; filmId: number | null; grade: string; wins: number; noms: number; rank: number };
export type RankInput = {
  rawFilmsData: any[];
  dbStats: YearStats;
  considerationsByYear: ConsiderationsByYear;
  filmIdMap: Record<string, number>;
  dbFilmsData: Array<{ release_year: number; title: string; grade: string; film_id: number }>;
};

export function rankYear(year: number, { rawFilmsData, dbStats, considerationsByYear, filmIdMap, dbFilmsData }: RankInput, limit = 10): TopItem[] {
  const facts = (t: string) => ({ ...(dbStats[year]?.[t] ?? { wins: 0, noms: 0, tier: 0 }), consid: considerationsByYear[year]?.[t.toLowerCase()] ?? 0 });
  // the reviews table is the authority on grades; films.json fills in where it has none
  const graded = dbFilmsData.filter(f => f.release_year === year);
  const dbGrade = new Map(graded.map(f => [f.title.toLowerCase(), f.grade]));
  const st = rawFilmsData.filter(f => String(f.year).trim() === String(year));
  const films: Omit<TopItem & Rankable, "rank">[] = st.length
    ? st.map(f => ({ key: f.id, film: f.title, filmId: filmIdMap[`${year}|${f.title.toLowerCase()}`] ?? null, grade: dbGrade.get(f.title.toLowerCase()) || f.grade || "-", ...facts(f.title) }))
    : graded.map(f => ({ key: f.film_id, film: f.title, filmId: f.film_id, grade: f.grade || "-", ...facts(f.title) }));
  // before Rich Picks there's nothing of Rich's to tie on, so those years keep the record's own order, numbered straight through
  if (year < RP_START) return films.map((f, i) => ({ f, i })).sort((a, b) => gv(b.f.grade) - gv(a.f.grade) || a.i - b.i).slice(0, limit).map(({ f }, i) => ({ ...f, rank: i + 1 }));
  return rankFilms(films, limit);
}

/** Credits and a short quote from the review, for drawing a film as a ticket. */
export type TicketInfo = { directors: string[]; writers: string[]; quote: string | null; consideredIn?: string[] };
