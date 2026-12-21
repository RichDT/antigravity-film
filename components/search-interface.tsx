"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type React from "react";
import { Search, Film as FilmIcon, User, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { HexIcon } from "@/components/admit-one/hex-icon";
import type { Film, Person } from "@/lib/types";
import { inServicePause } from "@/lib/service-pause";

interface SearchResults {
  films: Film[];
  people: Person[];
}

export function SearchInterface() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResults>({ films: [], people: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [failed, setFailed] = useState(false);

  const performSearch = useCallback(async (searchQuery: string) => {
    if (searchQuery.length < 2) {
      setResults({ films: [], people: [] });
      setHasSearched(false);
      return;
    }

    setIsLoading(true);
    setHasSearched(true);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data);
        setFailed(false);
      } else {
        setResults({ films: [], people: [] });
        setFailed(true);
      }
    } catch (error) {
      console.error("Search error:", error);
      setFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(query);
      
      // Update URL
      if (query) {
        router.replace(`/search?q=${encodeURIComponent(query)}`, { scroll: false });
      } else {
        router.replace("/search", { scroll: false });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, performSearch, router]);

  const totalResults = results.films.length + results.people.length;

  return (
    <div className="max-w-3xl">
      {/* Search field: a ticket, the magnifier on its stub */}
      <div className="stock relative flex items-stretch rounded-[14px] mb-8">
        <span className="flex items-center justify-center w-14 shrink-0 border-r-2 border-dashed border-perforation">
          <Search className="h-5 w-5 text-ink-muted" />
        </span>
        <span aria-hidden className="absolute left-14 -top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-background" />
        <span aria-hidden className="absolute left-14 -bottom-2 -translate-x-1/2 w-4 h-4 rounded-full bg-background" />
        <Input
          type="search"
          aria-label="Search the archive"
          placeholder="Films, directors, actors…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-14 flex-1 pl-4 pr-12 text-lg bg-transparent dark:bg-transparent border-0 shadow-none rounded-none rounded-r-[14px] text-ink placeholder:text-ink-muted/70 focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        {isLoading && (
          <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-ink-muted animate-spin" />
        )}
      </div>

      {/* Results */}
      {hasSearched && !isLoading && (
        <>
          <p className="text-[11px] uppercase tracking-ticket text-muted-foreground mb-6">
            {failed
              ? (inServicePause() ? "Search is paused until about December 8." : "Search isn’t available right now. Please try again shortly.")
              : totalResults === 0
              ? "No results found"
              : `Found ${totalResults} result${totalResults === 1 ? "" : "s"}`}
          </p>

          <div className="space-y-10">
            {results.films.length > 0 && (
              <section>
                <SectionHead icon={FilmIcon} label="Films" count={results.films.length} />
                <ul className="stock rounded-[14px] overflow-hidden">
                  {results.films.map((film, i) => (
                    <FilmResult key={film.id} film={film} first={i === 0} />
                  ))}
                </ul>
              </section>
            )}

            {results.people.length > 0 && (
              <section>
                <SectionHead icon={User} label="People" count={results.people.length} />
                <ul className="stock rounded-[14px] overflow-hidden grid sm:grid-cols-2">
                  {results.people.map((person, i) => (
                    <PersonResult key={person.id} person={person} index={i} />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}

      {/* Initial state */}
      {!hasSearched && (
        <div className="flex flex-col items-center text-center py-12 gap-4">
          <HexIcon icon={Search} tone="page" size="lg" />
          <p className="text-sm text-muted-foreground">Start typing to search the archive</p>
        </div>
      )}
    </div>
  );
}

function SectionHead({ icon, label, count }: { icon: React.ElementType; label: string; count: number }) {
  return (
    <h2 className="flex items-center gap-2.5 mb-3">
      <HexIcon icon={icon} tone="page" size="sm" />
      <span className="font-display text-2xl font-black uppercase leading-none">{label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      <span aria-hidden className="flex-1 border-t border-border" />
    </h2>
  );
}

function FilmResult({ film, first }: { film: Film; first: boolean }) {
  return (
    <li className={first ? "" : "border-t-2 border-dotted border-perforation"}>
      <Link href={`/film/${film.id}`} className="group flex items-baseline gap-4 px-5 py-3.5 hover:bg-secondary transition-colors">
        <span className="font-display text-2xl font-black leading-none w-14 shrink-0 tabular-nums text-ink-muted">{film.year ?? "—"}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-xl font-black uppercase leading-tight group-hover:text-accent">{film.title}</span>
          {film.aka && <span className="block text-xs italic text-muted-foreground">{film.aka}</span>}
          {film.director && <span className="block text-xs text-muted-foreground mt-0.5">Dir. {film.director}</span>}
          {film.synopsis && <span className="block mt-1 text-xs text-muted-foreground line-clamp-2">{film.synopsis}</span>}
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
