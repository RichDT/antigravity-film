// The one order for films within a year, used by the homepage, year pages, film tickets, and share cards.
// Grade first, then Rich Picks wins, then nominations, then the number of considerations. Years Rich never graded in full
// follow rankPartlyGraded instead. Films still level after that are true ties: they share a
// number and the numbers after them are skipped (6, 6, 8).

const GV: Record<string, number> = { "A+": 15, A: 14, "A-": 13, "B+": 12, B: 11, "B-": 10, "C+": 9, C: 8, "C-": 7, "D+": 6, D: 5, "D-": 4, "F+": 3, F: 2, "F-": 1 };
export const gv = (g: string) => !g || g === "-" ? 0 : g.includes("//") ? g.split("//").reduce((s, p) => s + (GV[p.trim()] || 0), 0) / 2 : GV[g.trim()] || 0;

/** The first Rich Picks year. */
export const RP_START = 2005;

/** Years with only a few grades, carried over from Rich's old blog. Ranking by grade alone would put every graded film
 *  above winners that have none. */
const PARTLY_GRADED = new Set([2005, 2006, 2007, 2012, 2013, 2014]);

export type Rankable = { film: string; grade: string; wins: number; noms: number; tier: number; consid: number; liveFeature?: boolean };

/** Films in their order, numbered; films level with the one before share its number. */
function numbered<T extends Rankable>(films: T[], level: (a: T, b: T) => boolean): (T & { rank: number })[] {
  const out: (T & { rank: number })[] = [];
  for (const [i, f] of films.entries()) out.push({ ...f, rank: i && level(films[i - 1], f) ? out[i - 1].rank : i + 1 });
  return out;
}

/** Years with only a few grades. Films stand by their film-category result (won, then nominated), wins, nominations, and
 *  considerations. Then the places held by graded films are refilled in grade order, so a better grade always ranks higher
 *  and ungraded films keep their places. Last, a graded film nominated for Live-Action or International Feature never falls
 *  below an ungraded film with no film-category nomination. */
export function rankPartlyGraded<T extends Rankable>(films: T[], limit = Infinity): (T & { rank: number })[] {
  const byRecord = (a: T, b: T) => b.tier - a.tier || b.wins - a.wins || b.noms - a.noms || b.consid - a.consid;
  const byGrade = (a: T, b: T) => gv(b.grade) - gv(a.grade);
  const record = [...films].sort((a, b) => byRecord(a, b) || byGrade(a, b) || a.film.localeCompare(b.film));
  const graded = record.filter(f => gv(f.grade)).sort(byGrade); // the sort is stable, so equal grades keep the record's order
  let next = 0;
  const placed = record.map(f => gv(f.grade) ? graded[next++] : f);
  const end = placed.findLastIndex(f => f.liveFeature && gv(f.grade) > 0) + 1;
  const yields = (f: T) => !gv(f.grade) && !f.tier;
  const head = placed.slice(0, end);
  const order = [...head.filter(f => !yields(f)), ...head.filter(yields), ...placed.slice(end)];
  return numbered(order, (a, b) => byRecord(a, b) === 0 && byGrade(a, b) === 0).filter(f => f.rank <= limit);
}

/** Sorted, ranked films. A limit of 10 keeps every film ranked 10 or better, so a tie at No. 10 can give more than ten. */
export function rankFilms<T extends Rankable>(films: T[], limit = Infinity): (T & { rank: number })[] {
  const hasGrades = films.some(f => gv(f.grade) > 0);
  const order = (a: T, b: T) =>
    (hasGrades ? gv(b.grade) - gv(a.grade) : b.tier - a.tier) || b.wins - a.wins || b.noms - a.noms || b.consid - a.consid;
  // tied films are listed alphabetically
  return numbered([...films].sort((a, b) => order(a, b) || a.film.localeCompare(b.film)), (a, b) => order(a, b) === 0).filter(f => f.rank <= limit);
}

export type YearStats = Record<number, Record<string, { wins: number; noms: number; tier: number; liveFeature?: boolean }>>;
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

const normalTitle = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();

// Each year's films by a forgiving form of their title, so films.json's "Matrix: Resurrections" finds our
// "Matrix Resurrections". Built once per map, since the homepage ranks every year from the same one.
const titleIndexes = new WeakMap<Record<string, number>, Map<string, { id: number; title: string }>>();
function titleIndex(filmIdMap: Record<string, number>) {
  let index = titleIndexes.get(filmIdMap);
  if (!index) {
    index = new Map();
    for (const [key, id] of Object.entries(filmIdMap)) {
      const cut = key.indexOf("|"), title = key.slice(cut + 1);
      const k = `${key.slice(0, cut)}|${normalTitle(title)}`;
      if (!index.has(k)) index.set(k, { id, title });
    }
    titleIndexes.set(filmIdMap, index);
  }
  return index;
}

export function rankYear(year: number, { rawFilmsData, dbStats, considerationsByYear, filmIdMap, dbFilmsData }: RankInput, limit = 10): TopItem[] {
  // Rich Picks results by title, whatever its capitals
  const stats = new Map(Object.entries(dbStats[year] ?? {}).map(([t, s]) => [t.toLowerCase(), { t, ...s }]));
  const facts = (t: string) => {
    const { wins, noms, tier, liveFeature } = stats.get(t.toLowerCase()) ?? { wins: 0, noms: 0, tier: 0, liveFeature: false };
    return { wins, noms, tier, liveFeature, consid: considerationsByYear[year]?.[t.toLowerCase()] ?? 0 };
  };
  // The database decides which films Rich has graded and how their titles are spelled. films.json adds the year's other films;
  // a graded one the database doesn't know under that title is an old spelling of a film it does, so it's left out.
  const graded = new Map(dbFilmsData.filter(f => f.release_year === year).map(f => [f.film_id, f]));
  const films: Omit<TopItem & Rankable, "rank">[] = [];
  const seen = new Set<number>();
  for (const f of rawFilmsData) {
    if (String(f.year).trim() !== String(year)) continue;
    const id = filmIdMap[`${year}|${f.title.toLowerCase()}`];
    const hit = id ? { id, title: f.title } : titleIndex(filmIdMap).get(`${year}|${normalTitle(f.title)}`);
    if (hit ? seen.has(hit.id) : gv(f.grade)) continue;
    if (hit) seen.add(hit.id);
    const ours = hit && graded.get(hit.id);
    const title = ours?.title ?? (hit && stats.get(hit.title.toLowerCase())?.t) ?? f.title;
    films.push({ key: f.id, film: title, filmId: hit?.id ?? null, grade: ours?.grade || "-", ...facts(hit && !ours ? hit.title : title) });
  }
  for (const f of graded.values()) if (!seen.has(f.film_id)) films.push({ key: f.film_id, film: f.title, filmId: f.film_id, grade: f.grade || "-", ...facts(f.title) });
  // before Rich Picks there's nothing of Rich's to tie on, so those years keep the record's own order, numbered straight through
  if (year < RP_START) return films.map((f, i) => ({ f, i })).sort((a, b) => gv(b.f.grade) - gv(a.f.grade) || a.i - b.i).slice(0, limit).map(({ f }, i) => ({ ...f, rank: i + 1 }));
  return PARTLY_GRADED.has(year) ? rankPartlyGraded(films, limit) : rankFilms(films, limit);
}

/** What the homepage timeline charts for a year. */
export type YearMeasures = { graded: number; aLevel: number; nominated: number; awarded: number; wins: number; topWins: number; topWinners: { title: string; id: number | null }[] };

export function measureYear(year: number, { dbStats, filmIdMap, dbFilmsData }: Pick<RankInput, "dbStats" | "filmIdMap" | "dbFilmsData">): YearMeasures {
  const grades = dbFilmsData.filter(f => f.release_year === year).map(f => gv(f.grade)).filter(Boolean);
  const films = Object.entries(dbStats[year] ?? {});
  const topWins = Math.max(0, ...films.map(([, x]) => x.wins));
  return {
    graded: grades.length, aLevel: grades.filter(v => v >= 12.5).length, // A- // B+ and above
    nominated: films.filter(([, x]) => x.noms > 0).length, awarded: films.filter(([, x]) => x.wins > 0).length,
    wins: films.reduce((a, [, x]) => a + x.wins, 0), topWins,
    // films tied for the most wins, alphabetically
    topWinners: topWins ? films.filter(([, x]) => x.wins === topWins).map(([t]) => t).sort((a, b) => a.localeCompare(b))
      .map(title => ({ title, id: filmIdMap[`${year}|${title.toLowerCase()}`] ?? null })) : [],
  };
}

/** Credits and a short quote from the review, for drawing a film as a ticket. */
export type TicketInfo = { directors: string[]; writers: string[]; quote: string | null; consideredIn?: string[] };
