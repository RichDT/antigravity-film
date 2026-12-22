import type React from "react";
// The right-hand side of a year page's header: a ticket for the year's Rich Picks Best Picture (or, while the
// season is open, the highest-graded film so far) and the spread of the year's grades. Display only: every figure
// comes from data the page already loads.
import Link from "next/link";
import { Ticket, TicketLabel, TicketRows, StubGrade } from "@/components/admit-one/ticket";
import { GRADE_STOCK } from "@/lib/grade-tints";

export type YearTicketFilm = {
  filmId: number;
  title: string;
  grade: string;
  directors: string[];
  stats: { label: string; text: string } | null;
  /** Category pages: credit rows in place of Dir. + stats, and the title's own link (a person, say). */
  rows?: { label: string; value: React.ReactNode }[];
  titleHref?: string;
  /** 2012–2014 (no grades on record): the film's rank in its year, shown where the grade would be */
  rank?: { rank: number; of: number } | null;
};

const join = (n: string[]) => n.length < 2 ? (n[0] ?? "") : n.length === 2 ? `${n[0]} and ${n[1]}` : `${n.slice(0, -1).join(", ")}, and ${n[n.length - 1]}`;

export function YearTicket({ film, label, year }: { film: YearTicketFilm; label: string; year: number }) {
  const rows = film.rows ?? [
    ...(film.directors.length ? [{ label: film.directors.length > 1 ? "Dirs." : "Dir.", value: join(film.directors) }] : []),
    ...(film.stats ? [{ label: film.stats.label, value: film.stats.text }] : []),
  ];
  return (
    <Ticket
      grade={film.grade}
      className="rounded-[16px] md:min-h-[13rem] md:[&>div:last-child]:[container-type:size] md:[&>div:last-child]:gap-3 [&>div:first-child]:gap-3 [&>div:first-child]:p-5 md:[&>div:first-child]:p-6 [&>div:last-child]:p-5 max-md:[&>div:last-child]:flex-row max-md:[&>div:last-child]:items-center max-md:[&>div:last-child]:justify-start max-md:[&>div:last-child]:gap-4 max-md:[&>div:last-child]:py-4 md:[&>div:last-child]:w-40 md:[&>div:last-child]:p-6 [&>div:last-child]:rounded-b-[16px] md:[&>div:last-child]:rounded-r-[16px]"
      stub={
        // when the stub is below, the label takes the rows' label column (w-16, gap-4) so the grade starts under their values
        <>
          {!film.grade && film.rank ? (
            <>
              <TicketLabel className="text-[10px] max-md:w-16 max-md:shrink-0">Rank in year</TicketLabel>
              <RankLine rank={film.rank} className="text-5xl md:text-6xl" />
              <Link href={`/year/${year}`} className="text-[10px] uppercase tracking-ticket text-ink-muted hover:text-ink max-md:ml-auto max-md:text-right">of {film.rank.of} films</Link>
            </>
          ) : (
            <>
              <TicketLabel className="text-[10px] max-md:w-16 max-md:shrink-0">Grade</TicketLabel>
              <StubGrade grade={film.grade} className={film.grade?.includes("//") ? "text-5xl md:text-[2.5rem]" : "text-5xl md:text-6xl"} splitClassName="w-24" />
              <Link href={`/film/${film.filmId}#review`} className="text-[10px] uppercase tracking-ticket text-ink-muted hover:text-ink max-md:ml-auto max-md:text-right">Full review</Link>
            </>
          )}
        </>
      }
    >
      <div className="flex items-center justify-between gap-3">
        <TicketLabel as="span" className="text-[10px]">{label}</TicketLabel>
        <TicketLabel as="span" className="text-[10px]">{year}</TicketLabel>
      </div>
      <h2 className={`font-display font-black uppercase leading-[0.86] text-balance break-words ${film.title.length > 22 ? "text-3xl md:text-[2.6rem]" : "text-4xl md:text-5xl"}`}>
        <Link href={film.titleHref ?? `/film/${film.filmId}`} className="hover:opacity-75">{film.title}</Link>
      </h2>
      <TicketRows rows={rows} className="text-xs [&_dt]:w-16 [&_dt]:text-[10px] [&>div]:py-1.5 [&>div:last-child]:border-b-0" />
    </Ticket>
  );
}

/** A rank where a grade would be: "No. 3" in the display face. */
export function RankLine({ rank, className = "" }: { rank: { rank: number; of: number }; className?: string }) {
  return (
    <p className={`flex items-baseline font-display font-black leading-none whitespace-nowrap ${className}`}>
      <span className="sr-only">Ranked {rank.rank} of {rank.of} in its year</span>
      <span aria-hidden className="text-[0.4em] mr-[0.12em] tracking-normal">No.</span>
      <span aria-hidden>{rank.rank}</span>
    </p>
  );
}

const SCALE = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F+", "F", "F-"];
const norm = (g: string) => g.trim().replace(/[–—−]/g, "-");
const show = (g: string) => g.replace("-", "–");

/** How many of the year's films got each grade, A+ to F–. A split grade (A//A-) counts half to each side. */
export function GradeSpread({ grades, year }: { grades: string[]; year: number }) {
  const counts = new Map<string, number>(SCALE.map(g => [g, 0]));
  let films = 0;
  for (const raw of grades) {
    const parts = raw.split("//").map(norm).filter(p => counts.has(p));
    if (!parts.length) continue;
    films++;
    for (const p of parts) counts.set(p, counts.get(p)! + 1 / parts.length);
  }
  if (films === 0) return null;
  // trim empty grades off the low end so a strong year doesn't trail a row of blanks (keep down to C– at least)
  let last = SCALE.length - 1;
  while (last > 8 && counts.get(SCALE[last]) === 0) last--;
  const shown = SCALE.slice(0, last + 1);
  const max = Math.max(...shown.map(g => counts.get(g)!));
  const fmt = (n: number) => Number.isInteger(n) ? String(n) : `${Math.floor(n) || ""}½`;
  const hasHalves = shown.some(g => !Number.isInteger(counts.get(g)!));

  return (
    <figure className="mt-4">
      <figcaption className="flex items-baseline justify-between gap-3 mb-2">
        <span className="text-[10px] uppercase tracking-ticket text-muted-foreground">Grade spread · {films} {films === 1 ? "film" : "films"} graded</span>
        {hasHalves && <span className="text-[10px] text-muted-foreground/80">Split grades count half to each side</span>}
      </figcaption>
      <div className="flex items-end gap-1 h-24" role="list" aria-label={`Grades given to ${year} films`}>
        {shown.map(g => {
          const n = counts.get(g)!;
          return (
            <div key={g} role="listitem" aria-label={`${show(g)}: ${fmt(n) || 0}`} title={`${show(g)}: ${fmt(n) || 0} ${n === 1 ? "film" : "films"}`}
              className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1">
              {n > 0 && <span className="text-[10px] leading-none tabular-nums text-muted-foreground">{fmt(n)}</span>}
              <div className="w-full rounded-t-[3px]" style={{ height: n > 0 ? `${Math.max(6, (n / max) * 100)}%` : 2, background: n > 0 ? GRADE_STOCK[g[0]] : "var(--border)" }} />
            </div>
          );
        })}
      </div>
      <div className="flex gap-1 mt-1 border-t border-dashed border-border pt-1">
        {shown.map(g => <span key={g} className="flex-1 min-w-0 text-center font-display font-black text-xs leading-none text-muted-foreground">{show(g)}</span>)}
      </div>
    </figure>
  );
}
