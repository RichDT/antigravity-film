"use client";
// Year by year: did BAFTA, the Globes, the Oscars and the category's guild give their award to Rich Picks' winner?
// Scrolls sideways through the years; hovering a column lights it and names the year on the axis (scrolling the axis
// to it); a click on a column or on its year pins it, and the panel underneath says who each body chose that year.
import { useEffect, useRef, useState } from "react";
import type { AgreementRow, RichWinnerYear } from "@/lib/category-agreement";

const COL = 26; // px per year column
const HEX = "clip-hexagon w-[11px] h-[13px]";

export function AgreementStrip({ rows, richYears, categoryName }: { rows: AgreementRow[]; richYears: RichWinnerYear[]; categoryName: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const active = hover ?? pinned;
  const scroller = useRef<HTMLDivElement>(null);
  const years = rows[0]?.cells.map(c => c.year) ?? [];

  // open on the latest years
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, []);

  // bring the active year's column fully into view (only when it is cut off, so the columns don't slide under the pointer)
  useEffect(() => {
    const el = scroller.current;
    if (!el || active == null) return;
    const i = years.indexOf(active);
    if (i < 0) return;
    const left = i * COL, right = left + COL, pad = COL;
    if (left - pad < el.scrollLeft) el.scrollTo({ left: Math.max(0, left - pad), behavior: "smooth" });
    else if (right + pad > el.scrollLeft + el.clientWidth) el.scrollTo({ left: right + pad - el.clientWidth, behavior: "smooth" });
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!rows.length) return null;
  const pin = (y: number) => setPinned(p => (p === y ? null : y));
  const colBg = (y: number) => (y === pinned ? "bg-foreground/15" : y === active ? "bg-foreground/10" : "");
  const rich = richYears.find(r => r.year === active)?.rich;

  return (
    <figure className="mt-4" onMouseLeave={() => setHover(null)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
        <span className="text-[10px] uppercase tracking-ticket text-muted-foreground">Rich Picks winner · also their winner?</span>
        <span className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className={`${HEX} bg-primary`} />Same</span>
          <span className="flex items-center gap-1"><span className={`${HEX} bg-foreground/25`} />Different</span>
          <span className="flex items-center gap-1"><span className="w-[11px] text-center">·</span>No award</span>
        </span>
      </figcaption>

      <div className="flex">
        {/* body names */}
        <div className="shrink-0 w-12 pr-1">
          {rows.map(r => <div key={r.org} className="h-[22px] flex items-center text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{r.label}</div>)}
        </div>

        {/* the years, scrolling sideways */}
        <div ref={scroller} className="relative flex-1 min-w-0 overflow-x-auto overflow-y-hidden [scrollbar-width:thin] [scrollbar-color:rgb(242_220_207/0.35)_transparent] [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)]">
          <div className="flex" style={{ width: years.length * COL }}>
            {years.map((y, i) => (
              <button key={y} type="button" onMouseEnter={() => setHover(y)} onFocus={() => setHover(y)} onBlur={() => setHover(null)} onClick={() => pin(y)}
                aria-pressed={pinned === y} aria-label={`${y}: show who each body chose`}
                className={`flex flex-col items-center rounded-[6px] transition-colors ${colBg(y)}`} style={{ width: COL }}>
                {rows.map(r => {
                  const c = r.cells[i];
                  return (
                    <span key={r.org} className="h-[22px] flex items-center justify-center">
                      {c.state === "none"
                        ? <span className="w-[11px] text-center text-[10px] text-muted-foreground/60">·</span>
                        : <span className={`${HEX} ${c.state === "agreed" ? "bg-primary" : "bg-foreground/25"}`} />}
                    </span>
                  );
                })}
                {/* the axis: every year, the active one in full */}
                <span className={`mt-1 pt-1 w-full border-t border-dashed border-border text-center tabular-nums leading-none ${y === active ? "font-display font-black text-[11px] text-primary" : "text-[9px] text-muted-foreground"}`}>
                  {y === active ? y : `’${String(y).slice(2)}`}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* agreement counts */}
        <div className="shrink-0 w-12 pl-1">
          {rows.map(r => (
            <div key={r.org} className="h-[22px] flex items-center justify-end text-[11px] tabular-nums">
              <b className="font-display font-black text-sm">{r.agreed}</b><span className="text-muted-foreground">/{r.decided}</span>
            </div>
          ))}
        </div>
      </div>

      {/* who each body chose, for the year in hand */}
      <div className="mt-3 min-h-[5.5rem] text-xs" aria-live="polite">
        {active == null ? (
          <p className="text-muted-foreground"><span className="pointer-coarse:hidden">Hover over a year to see who each body chose; click to keep it open.</span><span className="hidden pointer-coarse:inline">Tap a year to see who each body chose.</span></p>
        ) : (
          <div className="rounded-[10px] border border-border px-3 py-2">
            <div className="flex items-baseline justify-between gap-3 mb-1">
              <span className="font-display font-black text-base leading-none text-primary">{active}</span>
              {pinned === active && <button type="button" onClick={() => setPinned(null)} className="text-[10px] uppercase tracking-ticket text-muted-foreground hover:text-foreground">Close</button>}
            </div>
            <p className="mb-1 flex items-start"><span className="shrink-0 w-12 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground pt-px">Rich</span><span className="min-w-0">{rich ?? <span className="text-muted-foreground">No winner named</span>}</span></p>
            {rows.map(r => {
              const c = r.cells.find(x => x.year === active)!;
              return (
                <p key={r.org} className="flex items-start">
                  <span className="shrink-0 w-12 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground pt-px">{r.label}</span>
                  {c.state === "none"
                    ? <span className="text-muted-foreground">{rich ? `No ${r.label} award in ${categoryName}` : "—"}</span>
                    : c.state === "agreed"
                      ? <span className="flex items-center gap-1.5"><span className={`${HEX} bg-primary shrink-0`} />Same</span>
                      : <span className="min-w-0 flex items-start gap-1.5"><span className={`${HEX} bg-foreground/25 shrink-0 mt-px`} /><span className="min-w-0">{c.theirs}</span></span>}
                </p>
              );
            })}
          </div>
        )}
      </div>
    </figure>
  );
}
