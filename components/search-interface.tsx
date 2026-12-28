"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "@/components/site-link";
import type React from "react";
import { ChevronDown, Eye, Search, Film as FilmIcon, User, Loader2, X } from "lucide-react";
import { HexIcon } from "@/components/admit-one/hex-icon";
import { Notches, GradeStampSmall, HexGrade } from "@/components/admit-one/ticket";
import type { Show } from "@/lib/browse-data";
import type { Film, Person } from "@/lib/types";
import { inServicePause } from "@/lib/service-pause";

interface SearchResults {
  films: Film[];
  people: Person[];
  filmTotal: number;
  peopleTotal: number;
}
const NONE: SearchResults = { films: [], people: [], filmTotal: 0, peopleTotal: 0 };

const LETTERS = ["A", "B", "C", "D", "F"] as const;
// filters that cover films and people, and those that are about films alone (as grades are)
const SHOW_BOTH: [Show, string][] = [["won", "Won"], ["nominated", "Nominated"], ["considering", "Considering"]];
const SHOW_FILMS: [Show, string][] = [["graded", "Graded"], ["unseen", "To see"]];
const SHOW = [...SHOW_BOTH, ...SHOW_FILMS];
const SORT = [["newest", "Newest"], ["oldest", "Oldest"], ["grade", "Best grade"], ["title", "Title"]];

const tab = (on: boolean) => `px-3 py-1.5 rounded-[6px] border-2 text-[10px] uppercase tracking-ticket transition-colors ${
  on ? "border-stock bg-stock text-ink font-semibold" : "border-dashed border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"}`;
const select = "stock h-14 rounded-[14px] border border-border pl-4 pr-9 appearance-none font-display text-xl font-black focus:outline-none focus:ring-2 focus:ring-primary";
const Chevron = () => <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink" />;

export function SearchInterface({ counts, years }: { counts: Record<Show, number>; years: number[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [show, setShow] = useState<Show | "">(() => SHOW.find(([k]) => k === searchParams.get("show"))?.[0] ?? "");
  const [grades, setGrades] = useState((searchParams.get("grade") ?? "").replace(/[^ABCDF]/g, ""));
  const [year, setYear] = useState(searchParams.get("year") || "");
  const [sort, setSort] = useState(searchParams.get("sort") || "");
  const [results, setResults] = useState<SearchResults>(NONE);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingPeople, setLoadingPeople] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [failed, setFailed] = useState(false);

  const params = new URLSearchParams(Object.entries({ q: query, show, grade: grades, year, sort }).filter(([, v]) => v)).toString();
  const filtered = !!(show || grades || year);
  const filmsOnly = !!grades || SHOW_FILMS.some(([k]) => k === show);
  const active = query.length >= 2 || filtered;
  const latest = useRef(params);
  latest.current = params;

  // Debounced search; an answer that arrives after the search has changed again is dropped
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      router.replace(params ? `/search?${params}` : "/search", { scroll: false });
      if (!active) {
        setResults(NONE);
        setHasSearched(false);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setHasSearched(true);
      try {
        const res = await fetch(`/api/search?${params}`, { signal: abort.signal });
        const data = res.ok ? await res.json() : NONE;
        if (abort.signal.aborted) return;
        setResults(data);
        setFailed(!res.ok);
      } catch (error) {
        if (abort.signal.aborted) return;
        console.error("Search error:", error);
        setResults(NONE);
        setFailed(true);
      }
      setIsLoading(false);
    }, 300);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [params, active, router]);

  const showMore = async () => {
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/search?${params}&offset=${results.films.length}`);
      if (res.ok && latest.current === params) {
        const more = (await res.json()).films as Film[];
        setResults(r => ({ ...r, films: [...r.films, ...more.filter(m => !r.films.some(f => f.id === m.id))] }));
      }
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoadingMore(false);
    }
  };

  const showMorePeople = async () => {
    setLoadingPeople(true);
    try {
      const res = await fetch(`/api/search?${params}&list=people&offset=${results.people.length}`);
      if (res.ok && latest.current === params) {
        const more = (await res.json()).people as Person[];
        setResults(r => ({ ...r, people: [...r.people, ...more.filter(m => !r.people.some(p => p.id === m.id))] }));
      }
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setLoadingPeople(false);
    }
  };

  const clearFilters = () => { setShow(""); setGrades(""); setYear(""); };
  const totalResults = results.filmTotal + results.peopleTotal;

  const showButton = ([k, l]: [Show, string]) => (
    <button key={k} aria-pressed={show === k} onClick={() => setShow(show === k ? "" : k)} className={tab(show === k)}>{l} <span className="tracking-normal opacity-70">{counts[k].toLocaleString("en-US")}</span></button>
  );

  return (
    <div className="mt-8">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          {/* a ticket, the magnifier on its stub */}
          <label className="stock relative flex-1 basis-full md:basis-0 h-14 rounded-[14px] flex items-stretch focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
            <span className="relative flex items-center justify-center w-14 shrink-0"><Search className="h-5 w-5 text-ink-muted" /></span>
            <span className="relative flex-1 min-w-0 border-l-2 border-dashed border-perforation">
              <Notches size="sm" axis="y" />
              <input type="search" aria-label="Search the archive" placeholder="Films, directors, actors…" value={query} onChange={e => setQuery(e.target.value)}
                className="w-full h-full bg-transparent font-mono pl-4 pr-12 text-lg focus:outline-none placeholder:text-ink-muted/70" />
            </span>
            {isLoading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-ink-muted animate-spin" />}
          </label>
          <span className="relative"><select value={year} onChange={e => setYear(e.target.value)} aria-label="Year" className={select}>
            <option value="">All years</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select><Chevron /></span>
          <span className="relative"><select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort films by" className={select}>
            <option value="">{query.length >= 2 ? "Best match" : "Sort by"}</option>
            {SORT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select><Chevron /></span>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-4">
         <FilterGroup id="filters-both" label="Films & people" icons={[FilmIcon, User]}>
          <button aria-pressed={!show} onClick={() => setShow("")} className={tab(!show)}>All</button>
          {SHOW_BOTH.map(showButton)}
         </FilterGroup>
         <FilterGroup id="filters-films" label="Films only" icons={[FilmIcon]} className="lg:border-l lg:border-dashed lg:border-foreground/25 lg:pl-5">
          {SHOW_FILMS.map(showButton)}
          <div className="flex gap-2" role="group" aria-label="Rich’s grade">
            {LETTERS.map(l => {
              const on = grades.includes(l);
              return (
                <button key={l} aria-pressed={on} aria-label={`Grade ${l}`}
                  onClick={() => setGrades(LETTERS.filter(x => (x === l ? !on : grades.includes(x))).join(""))}
                  className={`transition-all ${on ? "hex-ring" : grades ? "opacity-45 hover:opacity-100" : "hover:scale-105"}`}><HexGrade grade={l} className="h-[42px] w-9" /></button>
              );
            })}
          </div>
         </FilterGroup>
        </div>
      </div>

      {/* Results */}
      {hasSearched && !(isLoading && totalResults === 0) && (
        <div className={`mt-10 transition-opacity ${isLoading ? "opacity-60" : ""}`}>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] uppercase tracking-ticket text-muted-foreground mb-6" aria-live="polite">
            {failed
              ? (inServicePause() ? "Search is paused until about December 8." : "Search isn’t available right now. Please try again shortly.")
              : totalResults === 0
              ? "No results found"
              : `Found ${totalResults.toLocaleString("en-US")} ${filmsOnly ? "film" : "result"}${totalResults === 1 ? "" : "s"}`}
            {filtered && <button onClick={clearFilters} className="inline-flex items-center gap-1 whitespace-nowrap uppercase tracking-ticket text-accent hover:underline"><X className="w-3 h-3" />Clear filters</button>}
          </p>

          <div className="space-y-10">
            {results.films.length > 0 && (
              <section>
                <SectionHead icon={FilmIcon} label="Films" count={results.filmTotal} />
                <ul className="space-y-3">
                  {results.films.map(film => <FilmResult key={film.id} film={film} />)}
                </ul>
                {results.films.length < results.filmTotal && (
                  <div className="mt-6 flex justify-center">
                    <button onClick={showMore} disabled={loadingMore || isLoading} className="btn-gold h-11 px-6 rounded-md disabled:opacity-60">
                      Show {Math.min(20, results.filmTotal - results.films.length)} more
                    </button>
                  </div>
                )}
              </section>
            )}

            {results.people.length > 0 && (
              <section>
                <SectionHead icon={User} label="People" count={results.people.length} of={results.peopleTotal} />
                <ul className="stock rounded-[14px] overflow-hidden grid sm:grid-cols-2">
                  {results.people.map((person, i) => (
                    <PersonResult key={person.id} person={person} index={i} />
                  ))}
                </ul>
                {results.people.length < results.peopleTotal && (
                  <div className="mt-6 flex justify-center">
                    <button onClick={showMorePeople} disabled={loadingPeople || isLoading} className="btn-gold h-11 px-6 rounded-md disabled:opacity-60">
                      Show {Math.min(20, results.peopleTotal - results.people.length)} more
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Initial state */}
      {!hasSearched && (
        <div className="flex flex-col items-center text-center py-16 gap-4">
          <HexIcon icon={Search} tone="page" size="lg" />
          <p className="text-sm text-muted-foreground">Start typing to search the archive, or pick a filter to browse</p>
        </div>
      )}
    </div>
  );
}

/** A row of filters under a small label that says what they apply to. */
function FilterGroup({ id, label, icons, className = "", children }: { id: string; label: string; icons: React.ElementType[]; className?: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-labelledby={id} className={`flex flex-col gap-2 ${className}`}>
      <p id={id} className="flex items-center gap-1.5 text-[10px] uppercase tracking-ticket text-muted-foreground">
        {icons.map((Icon, i) => <Icon key={i} aria-hidden className="w-3 h-3" />)}{label}
      </p>
      <div className="flex min-h-[42px] flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function SectionHead({ icon, label, count, of }: { icon: React.ElementType; label: string; count: number; of?: number }) {
  return (
    <h2 className="flex items-center gap-2.5 mb-3">
      <HexIcon icon={icon} tone="page" size="sm" />
      <span className="font-display text-2xl font-black uppercase leading-none">{label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{of && of > count ? `${count} of ${of.toLocaleString("en-US")}` : count.toLocaleString("en-US")}</span>
      <span aria-hidden className="flex-1 border-t border-border" />
    </h2>
  );
}

/** A film as a wide ticket: the year, the film, and the grade on a tear-off stub. */
function FilmResult({ film }: { film: Film }) {
  return (
    <li>
      <Link href={`/film/${film.id}`} className="stock group relative flex min-h-20 rounded-[14px] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-transform">
        <span className="flex items-center justify-center w-20 sm:w-28 shrink-0 font-display text-3xl sm:text-4xl font-black leading-none tabular-nums text-ink-muted">{film.year ?? "—"}</span>
        <span className="min-w-0 flex-1 self-center py-3.5 pr-5">
          <span className="block font-display text-xl sm:text-2xl font-black uppercase leading-[0.95] break-words group-hover:text-accent">{film.title}</span>
          {film.aka && <span className="block mt-1 text-xs italic text-muted-foreground">{film.aka}</span>}
          {film.director && <span className="block mt-1 text-xs text-muted-foreground">Dir. {film.director}</span>}
          {film.synopsis && <span className="block mt-1 text-xs text-muted-foreground line-clamp-2">{film.synopsis}</span>}
        </span>
        <span className="relative w-24 sm:w-32 shrink-0 flex items-center justify-center rounded-r-[14px] border-l-2 border-dashed border-perforation">
          <Notches size="sm" axis="y" />
          {film.grade ? <GradeStampSmall grade={film.grade} seed={Number(film.id)} className="my-2 h-[76px] w-[66px]" />
            : film.rank ? <span className="text-center"><span className="block text-[9px] uppercase tracking-ticket text-ink-muted">Rank in year</span><span className="mt-1 block font-display text-2xl font-black leading-none">No. {film.rank}</span></span>
            : film.unseen ? <span className="flex flex-col items-center gap-1 text-[9px] uppercase tracking-ticket text-sky-800"><HexIcon icon={Eye} tone="sky" size="sm" />To see</span>
            : <span className="px-3 text-center text-[9px] uppercase tracking-ticket text-ink-muted">Not graded</span>}
        </span>
      </Link>
    </li>
  );
}

function PersonResult({ person, index }: { person: Person; index: number }) {
  const words = person.name.split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0]?.[0] ?? "")).toUpperCase();
  // dotted rules between rows: above every row but the first in each column
  const rule = index === 0 ? "" : index === 1 ? "max-sm:border-t-2" : "border-t-2";
  return (
    <li className={`${rule} border-dotted border-perforation ${index % 2 === 1 ? "sm:border-l-2" : ""}`}>
      <Link href={`/person/${person.id}`} className="group flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors">
        <span aria-hidden className="w-9 h-10 clip-hexagon shrink-0 flex items-center justify-center" style={{ background: "var(--primary)" }}>
          <span className="clip-hexagon flex items-center justify-center font-display font-black text-sm text-primary"
            style={{ width: "calc(100% - 3px)", height: "calc(100% - 3px)", background: "color-mix(in srgb, var(--primary) 18%, var(--background))" }}>
            {initials || <User className="w-4 h-4" />}
          </span>
        </span>
        <span className="min-w-0 truncate text-sm font-medium group-hover:text-accent">{person.name}</span>
      </Link>
    </li>
  );
}
