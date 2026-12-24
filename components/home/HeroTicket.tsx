// Admit One tickets for the homepage: the hero, which cycles through this year's Top 10 so far,
// and the narrow ticket for Rich's Best Picture.
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Ticket, TicketLabel, TicketRows, GradeStamp, GradeStampWide, Notches, StubContent, pillClass, gradeParts } from "@/components/admit-one/ticket";
import { jitter } from "@/lib/jitter";
import type { TicketInfo } from "@/lib/home-rank";
import { Courier_Prime, Nothing_You_Could_Do } from "next/font/google";

// Rich's notes look typed onto the printed card: a typewriter's face in ribbon black, then marked and signed in blue pen
const typewriter = Courier_Prime({ weight: "400", subsets: ["latin", "latin-ext"], preload: false });
const pen = Nothing_You_Could_Do({ weight: "400", subsets: ["latin"], preload: false });
const RIBBON = "#2c2b33", PEN = "#1f3f95";

/** Set by hand: up to `x` and `y` px off its place, and `deg` degrees off level. */
const setByHand = (filmId: number, n: number, x: number, y: number, deg: number): React.CSSProperties =>
  ({ transform: `translate(${(jitter(filmId, n) * x).toFixed(1)}px, ${(jitter(filmId, n + 1) * y).toFixed(1)}px) rotate(${(jitter(filmId, n + 2) * deg).toFixed(2)}deg)` });

export type TicketFilm = { filmId: number; title: string; year: number; grade: string; rank?: number; stats?: { label: string; text: string } | null } & TicketInfo;

// "A and B"; "A, B, and C": the Oxford comma, as everywhere on the site (formatNamesList)
const join = (n: string[]) => n.length < 2 ? (n[0] ?? "") : n.length === 2 ? `${n[0]} and ${n[1]}` : `${n.slice(0, -1).join(", ")}, and ${n[n.length - 1]}`;

function creditRows(f: TicketFilm) {
  const dir = join(f.directors), wri = join(f.writers);
  const rows: { label: string; value: React.ReactNode }[] = [];
  if (dir && dir === wri) rows.push({ label: "Dir. & Wri.", value: dir });
  else { if (dir) rows.push({ label: "Dir.", value: dir }); if (wri) rows.push({ label: "Wri.", value: wri }); }
  return rows;
}

// The title and the grade are always the same size on the hero, at every width
const HERO_SIZE = "text-6xl sm:text-7xl md:text-8xl";
// the big stamp's letters are 96px: the text-8xl above

/** The pen stroke down the margin of a note. */
function PenStroke({ f, className }: { f: TicketFilm; className: string }) {
  const bow = jitter(f.filmId, 11) * 2.5, lean = jitter(f.filmId, 12) * 2;
  return (
    <svg aria-hidden viewBox="0 0 10 100" preserveAspectRatio="none" className={`absolute inset-y-0 h-full overflow-visible ${className}`}>
      <path d={`M${7 + lean} -1 C${3 + bow} 16 ${5.5 - bow} 34 ${3.5 + bow / 2} 52 S${2 - bow / 2} 84 ${6 - lean} 100`} fill="none" stroke={PEN} strokeWidth="2.1" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The review quote as another row of the card, "Notes", typed in a little out of true. On phones only its first line is indented past the label. */
function TypedNotes({ f }: { f: TicketFilm }) {
  return (
    <dl className="relative -mt-4 sm:flex sm:items-baseline sm:gap-4">
      <dt className="w-24 shrink-0 text-xs uppercase tracking-[0.18em] text-ink-muted max-sm:absolute max-sm:left-0 max-sm:top-1.5">Notes</dt>
      <dd className="relative min-w-0 flex-1 origin-left" style={setByHand(f.filmId, 1, 3.5, 3, 0.65)}>
        <PenStroke f={f} className="-left-4 w-2.5" />
        <p className={`${typewriter.className} text-[16px] leading-[1.5] text-pretty max-sm:indent-28 md:text-[17px]`} style={{ color: RIBBON, WebkitTextStroke: "0.2px" }}>
          “{f.quote}”{" "}
          <span className={`${pen.className} relative top-1 -my-2 ml-2 inline-block whitespace-nowrap indent-0 text-[23px] leading-none md:text-[25px]`}
            style={{ color: PEN, WebkitTextStroke: "0.5px", ...setByHand(f.filmId, 21, 3, 1.5, 3) }}>– Rich</span>
        </p>
      </dd>
    </dl>
  );
}

function HeroTicket({ f, live }: { f: TicketFilm; live: boolean }) {
  const rows = creditRows(f);
  rows.push({ label: "Rank", value: <Link href={`/year/${f.year}`} tabIndex={live ? 0 : -1} className="hover:underline underline-offset-2">No. {f.rank} of {f.year} so far</Link> });
  if (f.stats) rows.push({ label: f.stats.label, value: f.stats.text });
  return (
    <Ticket sideFrom="lg"
      className="h-full"
      // tickets with a quote are all as tall as the tallest, so spare height is shared out between the parts
      bodyClassName="justify-between"
      stub={
        <StubContent label="Grade" line={<GradeStampWide grade={f.grade} seed={f.filmId} className={HERO_SIZE} />}
          mark={<GradeStamp grade={f.grade} seed={f.filmId} className="-mx-6" />}>
          <Link href={f.quote ? `/film/${f.filmId}#review` : `/film/${f.filmId}`} tabIndex={live ? 0 : -1} className={pillClass(true)}>
            {f.quote ? "Read the review" : "View the film"}
          </Link>
        </StubContent>
      }
    >
      <div className="flex items-center justify-between gap-4">
        <TicketLabel as="span">Admit one</TicketLabel>
        <TicketLabel as="span">{f.year}</TicketLabel>
      </div>
      <h2 className={`font-display ${HERO_SIZE} font-black uppercase leading-[0.85] text-balance break-words`}>
        <Link href={`/film/${f.filmId}`} tabIndex={live ? 0 : -1} className="hover:opacity-80">{f.title}</Link>
      </h2>
      <TicketRows rows={rows} />
      {f.quote && <TypedNotes f={f} />}
    </Ticket>
  );
}

const STEP_MS = 8000;

/**
 * The year's Top 10 so far, one ticket at a time. It moves on every few seconds, crossfading, and
 * holds while the pointer or keyboard focus is on it, while it is scrolled out of view, when the
 * visitor has paused it, or when they ask their system for reduced motion.
 */
export function HeroCarousel({ films, year }: { films: TicketFilm[]; year: number }) {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);      // pointer or focus inside
  const [paused, setPaused] = useState(false);  // the visitor's pause button
  const [visible, setVisible] = useState(false);
  const [still, setStill] = useState(false);    // prefers-reduced-motion
  const ref = useRef<HTMLElement>(null);
  const swipe = useRef<number | null>(null);
  const n = films.length;

  // Tickets with a quote share the tallest one's height, so turning between them moves nothing. One
  // without a quote would be left with a hole, so the carousel closes up to that ticket's own height.
  const deck = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = deck.current; if (!el) return;
    const measure = () => {
      const slide = el.children[i] as HTMLElement | undefined;
      const h = slide && !films[i]?.quote ? slide.offsetHeight : el.offsetHeight;
      if (h) setHeight(h);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.children[i]) ro.observe(el.children[i]);
    return () => ro.disconnect();
  }, [i, films]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setStill(mq.matches); set();
    mq.addEventListener("change", set); return () => mq.removeEventListener("change", set);
  }, []);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio > 0.4), { threshold: [0, 0.4, 1] });
    io.observe(el); return () => io.disconnect();
  }, []);
  const running = n > 1 && visible && !held && !paused && !still;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setI(x => (x + 1) % n), STEP_MS);
    return () => clearTimeout(t);
  }, [running, i, n]);

  if (!n) return null;
  const go = (k: number) => setI(((k % n) + n) % n);
  const btn = "touch-target inline-flex size-9 items-center justify-center rounded-full border border-foreground/40 text-foreground hover:bg-foreground hover:text-background transition-colors";

  return (
    <section ref={ref} aria-roledescription="carousel" aria-label={`Rich’s Top 10 of ${year} so far`}
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHeld(false); }}
      className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
      {/* every ticket shares one grid cell; a sideways swipe turns it */}
      <div style={{ height }} className="motion-safe:transition-[height] motion-safe:duration-300">
      <div ref={deck} className="grid grid-cols-[minmax(0,1fr)]" style={{ touchAction: "pan-y" }}
        onPointerDown={e => { if (e.pointerType !== "mouse") swipe.current = e.clientX; }}
        onPointerUp={e => { const x0 = swipe.current; swipe.current = null; if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 48) go(i + (dx < 0 ? 1 : -1)); }}
        onPointerCancel={() => { swipe.current = null; }}>
        {films.map((f, k) => (
          <div key={f.filmId} role="group" aria-roledescription="slide" aria-label={`No. ${f.rank}: ${f.title}`} aria-hidden={k !== i}
            className={`[grid-area:1/1] ${f.quote ? "" : "self-start"} transition-opacity ${k === i ? "opacity-100 duration-500 delay-200 ease-out" : "pointer-events-none opacity-0 duration-200 ease-in"}`}>
            <HeroTicket f={f} live={k === i} />
          </div>
        ))}
      </div>
      </div>
      {n > 1 && (
        <div className="mt-4 flex items-center gap-3">
          <button onClick={() => go(i - 1)} aria-label="Previous film" className={btn}><ChevronLeft className="size-4" /></button>
          <span className="flex-1 text-center text-xs tabular-nums text-muted-foreground sm:hidden" aria-live="polite">{i + 1} / {n}</span>
          <ol className="hidden flex-1 flex-wrap items-center justify-center gap-1.5 sm:flex">
            {films.map((f, k) => (
              <li key={f.filmId}>
                <button onClick={() => go(k)} aria-label={`No. ${f.rank}: ${f.title}`} aria-current={k === i ? "true" : undefined}
                  className={`touch-target h-7 min-w-7 rounded-full px-2 text-[11px] tabular-nums transition-colors ${k === i ? "bg-primary text-ink" : "text-muted-foreground hover:text-foreground"}`}>
                  {f.rank}
                </button>
              </li>
            ))}
          </ol>
          {!still && (
            <button onClick={() => setPaused(p => !p)} aria-label={paused ? "Play" : "Pause"} className={btn}>
              {paused ? <Play className="size-3.5" fill="currentColor" /> : <Pause className="size-3.5" fill="currentColor" />}
            </button>
          )}
          <button onClick={() => go(i + 1)} aria-label="Next film" className={btn}><ChevronRight className="size-4" /></button>
        </div>
      )}
    </section>
  );
}

/** A narrow, upright version of the share card, for Rich's Best Picture. */
export function MiniTicket({ f, label = "Admit one" }: { f: TicketFilm; label?: string }) {
  const rows = creditRows(f);
  const split = gradeParts(f.grade).length > 1; // a split grade's stamp only shares its line with the link on a wide enough card
  return (
    <article className="stock @container flex flex-col rounded-[14px]">
      <div className="flex flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <TicketLabel as="span" className="text-[10px]">{label}</TicketLabel>
          <TicketLabel as="span" className="text-[10px]">{f.year}</TicketLabel>
        </div>
        <h3 className="font-display text-4xl font-black uppercase leading-[0.86] text-balance break-words">
          <Link href={`/film/${f.filmId}`} className="hover:opacity-75">{f.title}</Link>
        </h3>
        <TicketRows rows={rows} className="text-xs [&>div]:flex-col [&>div]:items-start [&>div]:gap-0.5 [&>div]:py-1.5 [&_dt]:w-auto [&_dt]:text-[10px]" />
        {f.quote && (
          // the hero's typed notes, at this card's size: cut off after a few lines, and signed below
          <dl className="-mt-1.5">
            <dt className="text-[10px] uppercase tracking-[0.18em] text-ink-muted">Notes</dt>
            <dd className="relative mt-1.5 pl-3" style={setByHand(f.filmId, 1, 1.5, 1, 0.5)}>
              <PenStroke f={f} className="-left-0.5 w-1.5" />
              <p className={`${typewriter.className} line-clamp-4 text-[13px] leading-[1.45]`} style={{ color: RIBBON, WebkitTextStroke: "0.2px" }}>“{f.quote}”</p>
              <p className={`${pen.className} mt-0.5 pr-1 text-right text-[18px] leading-none`} style={{ color: PEN, WebkitTextStroke: "0.4px", ...setByHand(f.filmId, 21, 3, 1, 2.5) }}>– Rich</p>
            </dd>
          </dl>
        )}
      </div>
      <div aria-hidden className="relative h-0 border-t-2 border-dashed border-perforation"><Notches size="sm" /></div>
      <div className={`flex ${split ? "flex-col gap-3 @xs:flex-row @xs:items-center @xs:justify-between" : "items-center justify-between gap-3"} rounded-b-[14px] px-5 py-4`}>
        <div className="flex items-center gap-2.5">
          <TicketLabel as="span" className="text-[9px] [writing-mode:vertical-rl] rotate-180">Grade</TicketLabel>
          <GradeStampWide grade={f.grade} seed={f.filmId} className="text-6xl lg:max-xl:text-5xl" pad="px-7 py-3" />
        </div>
        <Link href={f.quote ? `/film/${f.filmId}#review` : `/film/${f.filmId}`} className={`${split ? "" : "text-right"} text-[10px] uppercase tracking-ticket text-ink-muted hover:text-ink`}>
          {f.quote ? "Full" : "View"}{split ? " " : <br />}{f.quote ? "review" : "film"}
        </Link>
      </div>
    </article>
  );
}
