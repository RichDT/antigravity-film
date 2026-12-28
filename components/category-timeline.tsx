'use client';

import { categoryLabel, filmRoles, roleLabel } from "@/lib/category-label";
import { CARD_TONE } from "@/components/admit-one/card-tone";
import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import Link from '@/components/site-link';
import { OtherAwardsRow, LinkedNamesList } from "@/components/award-icons";
import type { YearData, Nominee } from "@/lib/awards";
import type { ConsiderationRow } from "@/lib/consideration-rows";

/** A year still under consideration: Rich's considerations in this category, shaped like nominations. */
export type ConsiderationYear = { year: number; rows: ConsiderationRow[]; awardContexts?: Record<string, any> };

function formatAdaptedSource(text: string): React.ReactNode {
  if (!text) return text;
  let formatted = text.replace(/^(The|A|An)\s+/i, (match) => match.toLowerCase());

  const doubleQuoteMatch = formatted.match(/"([^"]+)"/);
  if (doubleQuoteMatch) {
    const title = doubleQuoteMatch[1];
    const parts = formatted.split(`"${title}"`);
    return <>{parts[0]}<span className="italic">{title}</span>{parts[1]}</>;
  }

  const singleQuoteMatch = formatted.match(/(^|\s)'([^']+)'(\s|[.,!?;:]|$)/);
  if (singleQuoteMatch) {
    const title = singleQuoteMatch[2];
    const parts = formatted.split(`'${title}'`);
    return <>{parts[0]}<span className="italic">{title}</span>{parts[1]}</>;
  }

  if (formatted.toLowerCase().includes("of the same name") || formatted.toLowerCase().includes("of the same title")) {
    return formatted;
  }

  const descriptorRegex = /\b(novel|book|play|film|memoir|biography|story|novella|series|character|novellas|short story|television series|comic book|graphic novel|article)\s+(?!by\b|written by\b|of\b|from\b)(.+?)(?:\s+by\b|\s+written by\b|$)/i;
  const descMatch = formatted.match(descriptorRegex);

  if (descMatch) {
    const title = descMatch[2];
    const parts = formatted.split(title);
    return <>{parts[0]}<span className="italic">{title}</span>{parts.slice(1).join(title)}</>;
  }

  return formatted;
}

function NomineeRow({
  nominee,
  isWinner,
  isActing,
  categoryGroup,
  categoryName,
  awardContexts,
  hasRichPick = true,
  isConsideration = false,
}: {
  nominee: Nominee;
  isWinner: boolean;
  isActing: boolean;
  categoryGroup: string;
  categoryName: string;
  awardContexts?: Record<string, any>;
  hasRichPick?: boolean;
  isConsideration?: boolean;
}) {
  const preposition = isActing ? "in" : "for";
  const showFilm = nominee.name !== nominee.film;

  let highlightText: React.ReactNode = nominee.name;
  let secondaryContent: React.ReactNode = null;

  // up for several films in the category: names once, each film on its own line (with its own badges)
  const severalFilms = nominee.performances && nominee.performances.length > 1 ? nominee.performances : null;
  const filmLines = severalFilms && (
    <div className="flex flex-col gap-0.5 mt-1">
      {severalFilms.map((perf, idx) => (
        <div key={idx} className="text-xs text-muted-foreground leading-snug flex flex-wrap items-center gap-x-2">
          <span>
            {perf.character && <>as {perf.character} in{" "}</>}
            <Link href={perf.film_id ? `/film/${perf.film_id}` : `/search?q=${encodeURIComponent(perf.film)}`} className="touch-target text-foreground/80 hover:text-accent hover:underline transition-colors">{perf.film}</Link>
            {perf.source && <> based on {formatAdaptedSource(perf.source)}</>}
          </span>
          {!isActing && perf.badges && Object.keys(perf.badges).length > 0 && (
            <span className="text-foreground">
              <OtherAwardsRow awards={perf.badges} categoryName={categoryName} categoryGroup={categoryGroup} awardContexts={awardContexts} currentFilm={perf.film}
                peopleIds={nominee.contributors?.map(c => c.id).filter((id): id is number => id != null) ?? []} />
            </span>
          )}
        </div>
      ))}
    </div>
  );

  // Ensemble honors a film's whole cast, so its rows are headed by the film too
  if (categoryGroup === "film" || categoryName === "Ensemble") {
    highlightText = nominee.film;
    if (nominee.contributors && nominee.contributors.length > 0) {
      secondaryContent = filmRoles(categoryName, nominee.contributors).map(([role, names]) => {
        return (
          <div key={role} className="text-xs text-muted-foreground leading-snug mt-0.5 group-hover:text-foreground/70 transition-colors">
            {role && <span className="font-medium mr-1">{roleLabel(role, names.length)}:</span>} <LinkedNamesList people={names} className="touch-target hover:text-accent hover:underline transition-colors" />
          </div>
        );
      });
    } else if (nominee.name && nominee.name !== nominee.film) {
      secondaryContent = <div className="text-xs text-muted-foreground leading-snug mt-0.5">{nominee.name}</div>;
    }
  } else if (categoryName === "Original Song") {
    highlightText = nominee.songTitle ? `"${nominee.songTitle}"` : "Unknown Song";

    let songCreators: React.ReactNode = null;
    if (nominee.contributors && nominee.contributors.length > 0) {
      const rolesMap = new Map<string, { id?: number; name: string }[]>();
      nominee.contributors.forEach(c => {
        const r = c.role || "Music & lyrics";
        if (!rolesMap.has(r)) rolesMap.set(r, []);
        rolesMap.get(r)!.push({ id: c.id, name: c.name });
      });
      songCreators = Array.from(rolesMap.entries()).map(([role, names]) => {
        const displayRole = (names.length > 1 && !role.includes('&') && !role.endsWith('s')) ? `${role}s` : role;
        return (
          <div key={role} className="text-xs text-muted-foreground leading-snug mt-0.5">
            <span className="font-medium mr-1">{displayRole}:</span> <LinkedNamesList people={names} className="touch-target hover:text-accent hover:underline transition-colors" />
          </div>
        );
      });
    } else if (nominee.name) {
      songCreators = <div className="text-xs text-muted-foreground leading-snug mt-0.5">{nominee.name}</div>;
    }

    secondaryContent = (
      <>
        <div className="text-xs text-muted-foreground leading-snug mt-0.5"><span className="italic">{nominee.film}</span></div>
        {songCreators}
      </>
    );
  } else if (categoryName === "Screenplay (Original)" || categoryName === "Screenplay (Adapted)") {
    const namesArray = nominee.contributors || [{ id: nominee.id, name: nominee.name, lastName: nominee.lastName, isInverted: nominee.isInverted }];
    highlightText = <LinkedNamesList people={namesArray} className="touch-target hover:text-accent hover:underline transition-colors" />;

    // Split credits (Story / Screenplay) as role lines, as on the year pages: only when every writer has a role and they differ
    let writers: React.ReactNode = null;
    const writerList = nominee.contributors ?? [];
    if (writerList.length > 1 && writerList.every(c => c.role)) {
      const rolesMap = new Map<string, { id?: number; name: string }[]>();
      writerList.forEach(c => {
        if (!rolesMap.has(c.role!)) rolesMap.set(c.role!, []);
        rolesMap.get(c.role!)!.push({ id: c.id, name: c.name });
      });
      if (rolesMap.size > 1) {
        writers = Array.from(rolesMap.entries()).map(([role, names]) => (
          <div key={role} className="text-xs text-muted-foreground leading-snug mt-0.5 group-hover:text-foreground/70 transition-colors">
            <span className="font-medium mr-1">{role}:</span> <LinkedNamesList people={names} className="touch-target hover:text-accent hover:underline transition-colors" />
          </div>
        ));
      }
    }

    let sourceStr: React.ReactNode = null;
    if (categoryName === "Screenplay (Adapted)" && nominee.adaptedSource) {
      sourceStr = <span className="text-muted-foreground/80"> based on {formatAdaptedSource(nominee.adaptedSource)}</span>;
    }

    secondaryContent = (
      <>
        <div className="text-xs text-muted-foreground leading-snug mt-0.5">
          {!severalFilms && <><span className="italic">{nominee.film}</span>{sourceStr}</>}
        </div>
        {writers}
      </>
    );
  } else if (categoryName === "Production Design" || categoryName === "Art Direction") {
    const namesArray = nominee.contributors || [{ id: nominee.id, name: nominee.name, lastName: nominee.lastName, isInverted: nominee.isInverted }];
    highlightText = <LinkedNamesList people={namesArray} className="touch-target hover:text-accent hover:underline transition-colors" />;

    let designers: React.ReactNode = null;
    if (nominee.contributors && nominee.contributors.length > 0) {
      const pd: { id?: number; name: string }[] = [];
      const sd: { id?: number; name: string }[] = [];
      nominee.contributors.forEach(c => {
        const r = c.role?.toLowerCase() || "";
        if (r.includes("set")) sd.push({ id: c.id, name: c.name });
        else pd.push({ id: c.id, name: c.name });
      });

      designers = (
        <>
          {pd.length > 0 && (
            <div className="text-xs text-muted-foreground leading-snug mt-0.5 group-hover:text-foreground/70 transition-colors">
              <span className="font-medium mr-1">Production design:</span> <LinkedNamesList people={pd} className="touch-target hover:text-accent hover:underline transition-colors" />
            </div>
          )}
          {sd.length > 0 && (
            <div className="text-xs text-muted-foreground leading-snug mt-0.5 group-hover:text-foreground/70 transition-colors">
              <span className="font-medium mr-1">Set decoration:</span> <LinkedNamesList people={sd} className="touch-target hover:text-accent hover:underline transition-colors" />
            </div>
          )}
        </>
      );
    }

    secondaryContent = (
      <>
        {!severalFilms && <div className="text-xs text-muted-foreground leading-snug mt-0.5"><span className="italic">{nominee.film}</span></div>}
        {designers || (
          nominee.role && <div className="text-xs text-muted-foreground leading-snug mt-0.5">· {nominee.role}</div>
        )}
      </>
    );
  } else {
    const namesArray = nominee.contributors || [{ id: nominee.id, name: nominee.name, lastName: nominee.lastName, isInverted: nominee.isInverted }];
    highlightText = <LinkedNamesList people={namesArray} className="touch-target hover:text-accent hover:underline transition-colors" />;

    if (!severalFilms) {
      if (isActing) {
        if (nominee.character || nominee.film) {
          secondaryContent = (
            <div className="text-xs text-muted-foreground leading-snug mt-0.5">
              {nominee.character && <>as {nominee.character} in{" "}</>}
              {nominee.film && (
                <Link href={nominee.film_id ? `/film/${nominee.film_id}` : `/search?q=${encodeURIComponent(nominee.film)}`} className="text-foreground/80 hover:text-accent hover:underline transition-colors">{nominee.film}</Link>
              )}
            </div>
          );
        }
      } else {
        let roleText = "";
        if (nominee.role) roleText = `· ${nominee.role}`;
        const combinedStr = `${roleText} ${showFilm ? nominee.film : ""}`.trim();
        if (combinedStr) {
          secondaryContent = <div className="text-xs text-muted-foreground leading-snug mt-0.5">{combinedStr}</div>;
        }
      }
    }
  }

  // Suppress unused variable warning for preposition
  void preposition;

  return (
    <div className={`flex items-start gap-2 py-1.5 px-2 border-l-4 transition-colors group ${
      isWinner && hasRichPick ? "border-primary rounded-r-[8px] rounded-l-[3px]" : "border-transparent rounded-[8px] hover:bg-secondary"
    } ${!hasRichPick ? "dimmed-entry" : ""}`}>
      {isConsideration ? (
        <div title="Under consideration" className="w-5 h-6 clip-hexagon flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "rgb(3 105 161 / 0.35)" }}>
          <div className="clip-hexagon flex items-center justify-center" style={{ width: "calc(100% - 2px)", height: "calc(100% - 2px)", background: "#e4eef3" }}>
            <Sparkles className="w-2.5 h-2.5 text-sky-700" />
          </div>
        </div>
      ) : hasRichPick ? (
        isWinner ? (
          <div className="w-5 h-6 clip-hexagon bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="font-display font-black text-[12px] text-ink">R</span>
          </div>
        ) : (
          <div className="w-5 h-6 clip-hexagon bg-border flex items-center justify-center flex-shrink-0 mt-0.5">
            <div className="clip-hexagon bg-secondary flex items-center justify-center" style={{ width: "calc(100% - 2px)", height: "calc(100% - 2px)" }}>
              <span className="font-display font-black text-[12px] text-muted-foreground">R</span>
            </div>
          </div>
        )
      ) : (
        <div className="w-5 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-border flex-shrink-0" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center flex-wrap gap-x-2">
          <span className={`text-sm ${isWinner && hasRichPick ? "font-semibold text-foreground drop-shadow-sm" : "text-foreground/90"}`}>
            {typeof highlightText === 'string' && !isActing && nominee.film ? (
              <Link href={nominee.film_id ? `/film/${nominee.film_id}` : `/search?q=${encodeURIComponent(nominee.film)}`} className="touch-target hover:text-accent hover:underline transition-colors">{highlightText}</Link>
            ) : highlightText}
          </span>
          <OtherAwardsRow
            awards={nominee.otherOtherAwards}
            categoryName={categoryName}
            categoryGroup={categoryGroup}
            awardContexts={awardContexts}
            currentFilm={nominee.film}
            peopleIds={nominee.contributors?.map(c => c.id).filter((id): id is number => id != null) ?? (nominee.id != null ? [nominee.id] : [])}
          />
        </div>

        {secondaryContent && (
          <div className="flex flex-col">
            {secondaryContent}
          </div>
        )}
        {filmLines}
      </div>
    </div>
  );
}

function YearBlock({
  yearData,
  isActing,
  index,
  categoryGroup,
  categoryName,
  showGuildNominees,
  considering,
  last,
}: {
  considering?: ConsiderationYear;
  last: boolean;
  yearData: YearData;
  isActing: boolean;
  index: number;
  categoryGroup: string;
  categoryName: string;
  showGuildNominees: boolean;
}) {
  const guildNominees = showGuildNominees ? (yearData.guildOnlyNominees ?? []) : [];

  // still open: under consideration, or nominated this season with no winner yet
  const open = !!considering || (!yearData.winner && yearData.nominees.length > 0 && yearData.year >= new Date().getFullYear() - 1);

  const tone = CARD_TONE[considering ? "considering" : yearData.winner ? "decided" : "open"];

  return (
    <div id={`y${yearData.year}`} className="relative scroll-mt-40">
      {/* this year's stretch of the rail, down to the next year's stop: solid once decided, dashed while open */}
      <span aria-hidden data-rail={open ? "open" : "decided"} className={`absolute -left-[1.1rem] md:-left-[1.35rem] border-l-2 border-primary/40 ${open ? "border-dashed" : ""} ${index === 0 ? "top-2" : "top-6"} ${last ? "bottom-2" : "-bottom-10"}`} />
      {/* the year's stop on the timeline rail */}
      <span aria-hidden className={`absolute -left-[1.41rem] md:-left-[1.67rem] top-5 w-3 h-3.5 clip-hexagon ${considering ? "bg-sky-400" : yearData.winner ? "bg-primary" : "bg-foreground/45"}`} />
    <div className={`stock rounded-[14px] overflow-hidden ${tone.card} animate-in slide-in-from-bottom-4 fade-in duration-500`} style={{ animationFillMode: "both", animationDelay: `${Math.min(index, 12) * 50}ms` }}>
      <div className={`flex items-center gap-3 px-4 pt-3 pb-2 border-b-2 border-dashed ${tone.top}`}>
        <Link
          href={`/year/${yearData.year}`}
          className="touch-target font-display text-3xl font-black leading-none hover:opacity-70 transition-opacity"
        >
          {yearData.year}
        </Link>
        {!yearData.parts && categoryLabel(categoryName, yearData.year) !== categoryName && (
          <span className="font-mono text-xs text-muted-foreground">Given as {categoryLabel(categoryName, yearData.year)}</span>
        )}
      </div>

      <div className="px-3 py-2 space-y-0.5">
        {considering?.rows.map(r => (
          <NomineeRow
            key={`c-${r.key}`}
            nominee={r.nominee}
            isWinner={false}
            isActing={isActing}
            categoryGroup={r.group}
            categoryName={categoryName}
            awardContexts={considering.awardContexts}
            isConsideration
          />
        ))}
        {[{ ...yearData, name: categoryLabel(categoryName, yearData.year) }, ...(yearData.parts ?? [])].map((award, a) => (
          <React.Fragment key={award.name}>
            {/* a year with separate awards names each one */}
            {yearData.parts && (
              <h3 className={`px-2 pb-1 font-display text-lg font-black uppercase leading-none ${a > 0 ? "mt-2 pt-3 border-t-2 border-dotted border-perforation" : "pt-1"}`}>{award.name}</h3>
            )}
            {[...(award.winner ? [award.winner] : []), ...(award.tiedWinners ?? []), ...award.nominees].map((nominee, i) => (
              <NomineeRow
                key={i}
                nominee={nominee}
                isWinner={!!nominee.isWinner}
                isActing={isActing}
                categoryGroup={categoryGroup}
                categoryName={categoryName}
                awardContexts={award.awardContexts}
                hasRichPick={true}
              />
            ))}
          </React.Fragment>
        ))}
        {guildNominees.length > 0 && (yearData.winner || yearData.nominees.length > 0 || (considering?.rows.length ?? 0) > 0) && (
          <div aria-hidden className="border-t-2 border-dotted border-perforation mx-2 my-1.5" />
        )}
        {guildNominees.map((nominee, i) => (
          <NomineeRow
            key={`guild-${i}`}
            nominee={nominee}
            isWinner={false}
            isActing={isActing}
            categoryGroup={categoryGroup}
            categoryName={categoryName}
            awardContexts={yearData.awardContexts}
            hasRichPick={false}
          />
        ))}
      </div>
    </div>
    </div>
  );
}

export function CategoryTimeline({
  years,
  isActing,
  categoryGroup,
  categoryName,
  considering = [],
}: {
  years: YearData[];
  isActing: boolean;
  categoryGroup: string;
  categoryName: string;
  considering?: ConsiderationYear[];
}) {
  const [showOnlyRichPicks, setShowOnlyRichPicks] = useState(false);
  // years still under consideration lead the timeline (merged with any other awards' nominees that year)
  const consideringByYear = new Map(considering.filter(c => c.rows.length > 0).map(c => [c.year, c]));
  const allYears: YearData[] = [
    ...[...consideringByYear.keys()].filter(y => !years.some(d => d.year === y)).map(y => ({ year: y, winner: null, nominees: [] } as YearData)),
    ...years,
  ].sort((a, b) => b.year - a.year);

  // the year in view, lit on the jump bar (and kept visible in it as the visitor scrolls)
  const [activeYear, setActiveYear] = useState<number | null>(allYears[0]?.year ?? null);
  const barRef = useRef<HTMLDivElement>(null);
  const yearKey = allYears.map(y => y.year).join(",");
  useEffect(() => {
    const els = yearKey.split(",").map(y => document.getElementById(`y${y}`)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const io = new IntersectionObserver(entries => {
      const top = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setActiveYear(Number(top.target.id.slice(1)));
    }, { rootMargin: "-170px 0px -55% 0px" });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, [yearKey]);
  useEffect(() => {
    const chip = barRef.current?.querySelector<HTMLElement>(`[data-year="${activeYear}"]`);
    const bar = barRef.current;
    if (chip && bar) bar.scrollTo({ left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
  }, [activeYear]);

  const hasAnyGuildNominees = years.some(y => y.guildOnlyNominees && y.guildOnlyNominees.length > 0);

  return (
    <div className="min-w-0">
      {hasAnyGuildNominees && (
        <div className="flex items-center justify-end mb-6">
          <label className="flex items-center gap-2 cursor-pointer group">
            <span className={`text-sm font-medium transition-colors ${showOnlyRichPicks ? 'text-muted-foreground' : 'text-foreground'}`}>All Guilds</span>
            <div className="relative inline-flex items-center h-6 rounded-full w-11 bg-secondary border border-border shadow-inner transition-colors focus-within:ring-2 focus-within:ring-accent/50">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={showOnlyRichPicks}
                onChange={(e) => setShowOnlyRichPicks(e.target.checked)}
              />
              <span className={`inline-block w-4 h-4 transform bg-accent rounded-full transition-transform duration-200 ease-in-out ${showOnlyRichPicks ? 'translate-x-6' : 'translate-x-1'}`} />
            </div>
            <span className={`text-sm font-medium transition-colors ${showOnlyRichPicks ? 'text-foreground' : 'text-muted-foreground'}`}>Rich Picks Only</span>
          </label>
        </div>
      )}

      {allYears.length > 1 && (
        // jump to a year: a perforated strip that stays under the site header
        <nav aria-label="Jump to year" className="sticky top-[4.6rem] md:top-24 z-20 -mx-1 mb-6 px-1 py-2 bg-background/90 backdrop-blur-md border-b border-dashed border-border">
          <div ref={barRef} className="relative flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {allYears.map(y => (
              <a key={y.year} href={`#y${y.year}`} data-year={y.year} aria-current={activeYear === y.year ? "true" : undefined}
                className={`shrink-0 px-2 py-1 rounded-full font-display font-black text-sm leading-none tabular-nums transition-colors hover:bg-foreground/10 ${activeYear === y.year ? "ring-1 ring-current bg-foreground/10" : ""} ${consideringByYear.has(y.year) ? "text-sky-300" : y.winner ? "text-primary" : "text-muted-foreground"}`}>
                {y.year}
              </a>
            ))}
          </div>
        </nav>
      )}

      {allYears.length === 0 ? (
        <div className="text-muted-foreground text-center py-20 italic">No historical data recorded for this category.</div>
      ) : (
        // the year tickets hang from a gold timeline rail, as the classic design's left rule; each draws its own stretch
        <div className="relative space-y-4 pl-6 md:pl-8">
          {allYears.map((yearData, index) => (
            <YearBlock
              key={yearData.year}
              yearData={yearData}
              isActing={isActing}
              index={index}
              categoryGroup={categoryGroup}
              categoryName={categoryName}
              showGuildNominees={!showOnlyRichPicks}
              considering={consideringByYear.get(yearData.year)}
              last={index === allYears.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
