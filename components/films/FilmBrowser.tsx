"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Search, Sparkles, Trophy, X } from "lucide-react";
import type { BrowseFilm } from "@/lib/browse-data";
import { gv } from "@/lib/home-rank";
import { GRADE_STOCK } from "@/lib/grade-tints";
import { GradeHex } from "@/components/home/YearLens";
import { HexIcon } from "@/components/admit-one/hex-icon";

const PAGE = 60;
const LETTERS = ["A", "B", "C", "D", "F"] as const;
const SHOW = [["graded", "Graded"], ["all", "All"], ["won", "Won"], ["nominated", "Nominated"], ["considering", "Considering"], ["unseen", "To see"]] as const;
const SORT = [["year", "Newest"], ["oldest", "Oldest"], ["grade", "Best grade"], ["title", "Title"]] as const;
type Show = (typeof SHOW)[number][0];
type Sort = (typeof SORT)[number][0];

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const sortTitle = (s: string) => fold(s).replace(/^(the|an?)\s+/, "").replace(/^[^a-z0-9]+/, "");
const matches = (f: BrowseFilm, s: Show) =>
  s === "graded" ? !!f.grade : s === "won" ? f.wins > 0 : s === "nominated" ? f.noms > 0 : s === "considering" ? f.considering : s === "unseen" ? f.unseen : true;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

const tab = (on: boolean) => `px-3 py-1.5 rounded-[6px] border-2 text-[10px] uppercase tracking-ticket transition-colors ${
  on ? "border-stock bg-stock text-ink font-semibold" : "border-dashed border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"}`;
const select = "stock h-11 rounded-[10px] border border-border px-3 font-display text-xl font-black focus:outline-none focus:ring-2 focus:ring-primary";

export function FilmBrowser({ films }: { films: BrowseFilm[] }) {
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("graded");
  const [letters, setLetters] = useState<string[]>([]);
  const [year, setYear] = useState("");
  const [sort, setSort] = useState<Sort>("year");
  const [limit, setLimit] = useState(PAGE);

  const years = useMemo(() => [...new Set(films.map(f => f.year))].sort((a, b) => b - a), [films]);
  const counts = useMemo(() => Object.fromEntries(SHOW.map(([k]) => [k, films.filter(f => matches(f, k)).length])), [films]);

  const found = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const list = films.filter(f => {
      if (!matches(f, show) || (year && f.year !== Number(year))) return false;
      // a split grade such as A-//B+ belongs to both letters
      if (letters.length && !(f.grade ?? "").split("//").some(g => letters.includes(g.trim()[0]))) return false;
      const text = fold(`${f.title} ${f.original ?? ""} ${f.directors.join(" ")}`);
      return words.every(w => text.includes(w));
    });
    const byTitle = (a: BrowseFilm, b: BrowseFilm) => sortTitle(a.title).localeCompare(sortTitle(b.title));
    return list.sort((a, b) =>
      sort === "title" ? byTitle(a, b)
      : sort === "grade" ? gv(b.grade ?? "") - gv(a.grade ?? "") || b.year - a.year || byTitle(a, b)
      : (sort === "year" ? b.year - a.year : a.year - b.year) || gv(b.grade ?? "") - gv(a.grade ?? "") || (a.rank ?? 999) - (b.rank ?? 999) || byTitle(a, b));
  }, [films, q, show, letters, year, sort]);

  const change = (fn: () => void) => { fn(); setLimit(PAGE); };
  const filtered = !!(q || show !== "graded" || letters.length || year);
  const clear = () => change(() => { setQ(""); setShow("graded"); setLetters([]); setYear(""); });

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 pt-10 pb-24">
      <p className="text-[10px] uppercase tracking-ticket text-muted-foreground">The programme</p>
      <h1 className="mt-2 font-display text-7xl md:text-9xl font-black uppercase leading-[0.82]">Films</h1>
      <p className="mt-4 font-reading text-[17px] text-muted-foreground max-w-2xl">
        Every film Rich has graded, nominated, or considered, and the ones he has yet to see. For other films in the awards record, use <Link href="/search" className="text-accent hover:underline">Search</Link>.
      </p>

      <div className="mt-8 space-y-4">
        <div className="flex flex-wrap gap-3">
          <label className="stock relative flex-1 min-w-[15rem] h-11 rounded-[10px] border border-border flex items-center focus-within:ring-2 focus-within:ring-primary">
            <Search className="absolute left-3 w-4 h-4 text-ink-muted" />
            <input value={q} onChange={e => change(() => setQ(e.target.value))} placeholder="Title or director" aria-label="Filter by title or director"
              className="w-full h-full bg-transparent pl-10 pr-3 text-base focus:outline-none placeholder:text-ink-muted/60" />
          </label>
          <select value={year} onChange={e => change(() => setYear(e.target.value))} aria-label="Year" className={select}>
            <option value="">All years</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={sort} onChange={e => change(() => setSort(e.target.value as Sort))} aria-label="Sort by" className={select}>
            {SORT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SHOW.map(([k, l]) => (
            <button key={k} aria-pressed={show === k} onClick={() => change(() => setShow(k))} className={tab(show === k)}>{l} <span className="tracking-normal opacity-70">{counts[k]}</span></button>
          ))}
          <span aria-hidden className="mx-1 h-7 border-l border-dashed border-foreground/25 max-sm:hidden" />
          <div className="flex gap-2" role="group" aria-label="Filter by grade">
          {LETTERS.map(l => {
            const on = letters.includes(l);
            return (
              <button key={l} aria-pressed={on} aria-label={`Grade ${l}`} onClick={() => change(() => setLetters(on ? letters.filter(x => x !== l) : [...letters, l]))}
                style={{ background: GRADE_STOCK[l] }}
                className={`w-9 h-9 rounded-[5px] font-display text-xl font-black leading-none text-ink transition-all ${on ? "ring-[3px] ring-primary" : letters.length ? "opacity-45 hover:opacity-100" : "hover:scale-105"}`}>{l}</button>
            );
          })}
          </div>
        </div>
      </div>

      <div className="mt-8 mb-3 flex items-center gap-3 text-xs text-muted-foreground" aria-live="polite">
        <span>{count(found.length, "film")}</span>
        {filtered && <button onClick={clear} className="inline-flex items-center gap-1 text-accent hover:underline"><X className="w-3 h-3" />Clear filters</button>}
        <span aria-hidden className="flex-1 border-t border-dashed border-foreground/25" />
      </div>

      {found.length === 0 && <p className="py-16 text-center text-muted-foreground">No films match.</p>}
      <ul className="grid md:grid-cols-2 gap-3">
        {found.slice(0, limit).map(f => {
          const open = f.unseen || f.considering;
          return (
            <li key={f.id}>
              <Link href={`/film/${f.id}`} className={`stock flex h-full rounded-[12px] overflow-hidden hover:-translate-y-0.5 transition-transform ${f.wins ? "shadow-[inset_4px_0_0_var(--primary)]" : ""}`}>
                <div className="flex-1 min-w-0 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-ticket text-ink-muted">{f.year}</p>
                  <h2 className="mt-1 font-display text-2xl font-black uppercase leading-[0.92] text-balance break-words">{f.title}</h2>
                  {f.original && <p className="mt-1 text-xs italic text-ink-muted">{f.original}</p>}
                  {f.directors.length > 0 && <p className="mt-1.5 text-xs text-ink-muted">Dir. {f.directors.join(", ")}</p>}
                  {(f.noms > 0 || open) && (
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {f.noms > 0 && <span>{f.wins > 0 && <><strong className="font-semibold">{count(f.wins, "win")}</strong> · </>}{count(f.noms, "nomination")}</span>}
                      {f.considering && <span className="inline-flex items-center gap-1 text-sky-800"><Sparkles className="w-3 h-3" />Under consideration</span>}
                    </p>
                  )}
                </div>
                {f.wins > 0 && (
                  <span role="img" aria-label="Rich Picks winner" className="self-center mr-3 w-7 h-8 shrink-0 clip-hexagon flex items-center justify-center bg-primary"><Trophy className="w-3.5 h-3.5 text-stock" strokeWidth={2.25} /></span>
                )}
                <div className="w-20 shrink-0 flex items-center justify-center border-l-2 border-dashed border-perforation">
                  {f.grade ? <GradeHex grade={f.grade} size="lg" />
                    : f.rank ? <span className="text-center"><span className="block text-[9px] uppercase tracking-wider text-ink-muted">Rank</span><span className="font-display text-2xl font-black leading-none">No. {f.rank}</span></span>
                    : f.unseen ? <span className="flex flex-col items-center gap-1 text-[9px] uppercase tracking-wider text-sky-800"><HexIcon icon={Eye} tone="sky" />To see</span>
                    : <span className="text-[9px] uppercase tracking-wider text-ink-muted text-center">No<br />grade</span>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {found.length > limit && (
        <div className="mt-8 flex justify-center">
          <button onClick={() => setLimit(n => n + PAGE)} className="btn-gold h-11 px-6 rounded-md">Show {Math.min(PAGE, found.length - limit)} more</button>
        </div>
      )}
    </div>
  );
}
