import Link from '@/components/site-link'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { useId } from 'react'
import { gradeStock } from '@/lib/grade-tints'
import { miss } from '@/lib/jitter'
import { APERTURE_ART, SMALL_CUTS } from '@/lib/aperture'

// ── Admit One parts ──────────────────────────────────────────────────────────
// Rose ticket stock on oxblood, from the original share card. A `stock` surface
// re-points the shared colour tokens (see globals.css), so anything placed on a
// ticket — names, badges, guild lists — prints in oxblood ink without changes.

/** Punched half-circles where a ticket's perforation meets its edge. */
export function Notches({ size = 'lg', axis = 'x' }: { size?: 'sm' | 'lg'; axis?: 'x' | 'y' }) {
  const d = size === 'lg' ? 'size-7' : 'size-4'
  // axis x: the perforation runs across the ticket (notches on its left and right ends)
  // axis y: it runs down the ticket (notches on its top and bottom ends)
  const pos =
    axis === 'x'
      ? size === 'lg'
        ? ['-left-3.5 -top-3.5', '-right-3.5 -top-3.5']
        : ['-left-2 -top-2', '-right-2 -top-2']
      : size === 'lg'
        ? ['-top-3.5 -left-3.5', '-bottom-3.5 -left-3.5']
        : ['-top-2 -left-2', '-bottom-2 -left-2']
  return (
    <>
      <span aria-hidden className={cn('pointer-events-none absolute rounded-full bg-background', d, pos[0])} />
      <span aria-hidden className={cn('pointer-events-none absolute rounded-full bg-background', d, pos[1])} />
    </>
  )
}

/** A dashed perforation across a ticket, with notches at both edges. */
export function Perforation({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('relative h-0 border-t-2 border-dashed border-perforation', className)}>
      <Notches axis="x" />
    </div>
  )
}

// The stub moves from below the ticket to its right at md, or at lg for the big tickets, whose
// long titles need the full width of a tablet
const STUB_SIDE = {
  md: {
    row: 'md:flex-row',
    stub: 'md:w-80 md:rounded-bl-none md:rounded-r-[22px] md:border-t-0 md:border-l-2',
    first: 'md:-top-3.5 md:-left-3.5',
    second: 'md:right-auto md:top-auto md:-bottom-3.5 md:-left-3.5',
  },
  lg: {
    row: 'lg:flex-row',
    stub: 'max-md:py-4 md:max-lg:py-5 lg:w-80 lg:rounded-bl-none lg:rounded-r-[22px] lg:border-t-0 lg:border-l-2',
    first: 'lg:-top-3.5 lg:-left-3.5',
    second: 'lg:right-auto lg:top-auto lg:-bottom-3.5 lg:-left-3.5',
  },
}

/** The full ticket: main body and a tear-off stub (at the side from `sideFrom` up, below it on narrower screens). */
export function Ticket({ children, stub, className, bodyClassName, sideFrom = 'md' }: { sideFrom?: 'md' | 'lg'; children: React.ReactNode; stub: React.ReactNode; className?: string; bodyClassName?: string }) {
  const side = STUB_SIDE[sideFrom]
  return (
    <article className={cn('stock flex flex-col rounded-[22px]', side.row, className)}>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-6 p-6 md:p-10", bodyClassName)}>{children}</div>
      <div className={cn('relative flex flex-col justify-between gap-6 rounded-b-[22px] border-t-2 border-dashed border-perforation p-6 md:p-10', side.stub)}>
        {/* notches: left/right while the stub is below (perforation across), top/bottom beside it (perforation down) */}
        <span aria-hidden className={cn('pointer-events-none absolute -left-3.5 -top-3.5 size-7 rounded-full bg-background', side.first)} />
        <span aria-hidden className={cn('pointer-events-none absolute -right-3.5 -top-3.5 size-7 rounded-full bg-background', side.second)} />
        {stub}
      </div>
    </article>
  )
}

/**
 * What a big ticket's stub holds (sideFrom="lg"), in the shape the stub has. Beside the ticket (wide
 * screens) it is a tall column: label, `mark`, button. Below the ticket it is a strip no taller than it
 * needs to be: the grade at the left and the button at the right, or under the grade if both don't fit.
 */
export function StubContent({ label, line, mark, children }: { label: string; line: React.ReactNode; mark: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 lg:hidden">
        <div className="flex items-center gap-3">
          <TicketLabel as="span" className="rotate-180 whitespace-nowrap text-[10px] [writing-mode:vertical-rl]">{label}</TicketLabel>
          {line}
        </div>
        <div className="flex flex-wrap items-center gap-3">{children}</div>
      </div>
      <div className="hidden flex-1 flex-col items-center gap-6 text-center lg:flex">
        <TicketLabel>{label}</TicketLabel>
        <div className="flex flex-1 items-center justify-center">{mark}</div>
        <div className="flex flex-col items-center gap-3">{children}</div>
      </div>
    </>
  )
}

/**
 * A grade's stamp on a small stub, by the stub's own shape: the hexagon while the stub is taller than it is wide,
 * and the low, wide stamp once it is wider than tall. The stub must be a size container ([container-type:size], with
 * its size set from outside and even padding) for its shape to be read; without one, the stamp is the wide one.
 * `className` gives the wide stamp's font size, `stampClassName` the hexagon's size; `stampSize` how finely it is cut.
 */
export function StubGrade({ grade, seed, className, stampClassName, stampSize }: { grade: string | null | undefined; seed?: number; className?: string; stampClassName?: string; stampSize?: 'sm' | 'md' }) {
  if (!gradeParts(grade).length) return <GradeLine grade={grade} className={className} />
  return (
    <>
      <GradeStampWide grade={grade} seed={seed} small pad="px-5 py-2" className={cn(className, '[@container_(max-aspect-ratio:1/1)]:hidden')} />
      <GradeStampSmall grade={grade} seed={seed} size={stampSize} className={cn('hidden [@container_(max-aspect-ratio:1/1)]:block', stampClassName)} />
    </>
  )
}

export function TicketLabel({ children, className, as: As = 'p' }: { children: React.ReactNode; className?: string; as?: 'p' | 'span' | 'dt' }) {
  return <As className={cn('text-xs uppercase tracking-ticket text-ink-muted', className)}>{children}</As>
}

/** Dotted rows of ticket details: Dir. / Wri. / Rank … */
export function TicketRows({ rows, className }: { rows: { label: string; value: React.ReactNode }[]; className?: string }) {
  if (!rows.length) return null
  return (
    <dl className={cn('flex flex-col text-sm', className)}>
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline gap-4 border-b-2 border-dotted border-perforation py-2">
          <dt className="w-24 shrink-0 whitespace-nowrap text-xs uppercase tracking-[0.18em] text-ink-muted">{r.label}</dt>
          <dd className="min-w-0 flex-1">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// ── Grades ───────────────────────────────────────────────────────────────────

export function gradeParts(grade: string | null | undefined): string[] {
  if (!grade) return []
  return grade.split(/\/+/).map((g) => g.trim()).filter(Boolean)
}

/** "A-" → "A–": the card sets minus signs as en dashes. */
export function displayGrade(g: string) {
  return g.replace(/-/g, '–')
}

// Big Shoulders Display Black, measured in em: a capital's ink is about 0.47 wide and 0.8 tall,
// a letter with its + or – about 0.99 wide; the + or – sits no lower than 0.62 below the cap line.
const CAP = 0.8, LETTER = 0.47, PAIR = 0.99, MARK_LOW = 0.62

// A point-up hexagon 100 wide: its corners, and the corner-to-corner diagonal (lower left to upper right)
const HEX_H = 200 / Math.sqrt(3), HEX_Q = HEX_H / 4, SLOPE = 1 / Math.sqrt(3)
const HEX = `50,0 100,${HEX_Q} 100,${HEX_Q * 3} 50,${HEX_H} 0,${HEX_Q * 3} 0,${HEX_Q}`
/** The two inks of a split grade, or one ink twice. */
const inks = (parts: string[]) => {
  const [a, b] = [gradeStock(parts[0]) ?? 'var(--stock)', gradeStock(parts[1] ?? parts[0]) ?? 'var(--stock)']
  return [a, b]
}

/**
 * Where the letters of a grade sit in the hexagon. A split grade is halved corner to corner: both letters share one
 * size (at most `max`), each as far from the diagonal as from the hexagon's edge.
 */
function hexLetters(parts: string[], max: number, clear = 11) {
  const [a, b] = parts.map(displayGrade)
  if (parts.length < 2) return [{ g: a ?? '–', x: 50, y: HEX_H / 2 + (CAP * Math.min(max, 50)) / 2, f: Math.min(max, 50), anchor: 'middle' as const }]
  // measured along the vertical, where a half is HEX_H / 2 deep: how much of it each grade's ink takes, in em
  const depth = (g: string) => g.length < 2 ? CAP + LETTER * SLOPE : MARK_LOW + PAIR * SLOPE
  const f = Math.min(max, (HEX_H / 2 - clear) / Math.max(depth(a), depth(b)))
  // each grade sits on the line through the centre at right angles to the diagonal
  const place = (g: string, sign: 1 | -1) => {
    const w = (g.length < 2 ? LETTER : PAIR) * f, spare = (HEX_H / 2 - depth(g) * f) / 2
    // distance out from the centre that puts the ink `spare` from the hexagon's edge
    const d = (HEX_H / 2 - spare - (CAP * f) / 2 - (w / 2) * SLOPE) / (2 * SLOPE)
      + (sign > 0 && g.length > 1 ? ((CAP - MARK_LOW) * f) / (2 * SLOPE) : 0)
    return { g, x: 50 + sign * d * 0.5 - w / 2, y: HEX_H / 2 + sign * d * (Math.sqrt(3) / 2) + (CAP * f) / 2, f, anchor: 'start' as const }
  }
  return [place(a, -1), place(b, 1)]
}

const UPPER_HALF = `0,${HEX_Q * 3} 0,${HEX_Q} 50,0 100,${HEX_Q}`, LOWER_HALF = `0,${HEX_Q * 3} 100,${HEX_Q} 100,${HEX_Q * 3} 50,${HEX_H}`

// Grades are stamped by hand onto a ruled hexagon printed on the ticket: first the colour, engraved with a camera's
// aperture (one stamp for each half of a split grade), then the letters in dark ink. Each strike lands a little off the
// printed lines, and off the others. The stamps have no border of their own, and each prints one flat ink: the engraving is where paper shows.

/** What is cut from the face of a small stamp, drawn in `colour`. */
function SmallCuts({ colour, edge, line }: { colour: string; edge: number; line: number }) {
  return (
    <g fill="none" stroke={colour}>
      <path d={SMALL_CUTS.edges} strokeWidth={edge} />
      <path d={SMALL_CUTS.lines} strokeWidth={line} />
      <path d={SMALL_CUTS.opening} fill={colour} stroke="none" />
    </g>
  )
}

/** `lg` for the big stubs, `md` about 110px wide (the same engraving, with heavier rules), `sm` for lists (fewer, bolder cuts). */
type StampSize = 'sm' | 'md' | 'lg'

/** The two ruled lines printed on a ticket, where a stamp should land; `sm` has room for only one. */
function PrintedHexagon({ size = 'lg' }: { size?: StampSize }) {
  const rule = (inset: number, width: number) => {
    const k = 1 - inset / 50
    return <polygon points={HEX} fill="none" stroke="currentColor" strokeWidth={width / k} strokeOpacity="0.7" transform={`translate(${50 * (1 - k)} ${(HEX_H / 2) * (1 - k)}) scale(${k})`} />
  }
  return <>{rule(0, { sm: 1.3, md: 1.1, lg: 0.7 }[size])}{size !== 'sm' && rule(size === 'md' ? 3 : 2.2, size === 'md' ? 0.6 : 0.35)}</>
}

/** A small stamped grade, for lists: the stamp's aperture, ruled edge, and worn ink, simplified to hold at this size. */
export function HexGrade({ grade, className = 'h-[46px] w-10' }: { grade: string | null | undefined; className?: string }) {
  const parts = gradeParts(grade), split = parts.length > 1
  const [a, b] = inks(parts)
  return (
    <svg role="img" aria-label={`Grade: ${parts.join(' / ') || 'none'}`} viewBox={`0 0 100 ${HEX_H}`} fill="currentColor" className={cn('clip-hexagon shrink-0 text-ink', className)}>
      <polygon points={HEX} fill={a} />
      {split && <polygon points={LOWER_HALF} fill={b} />}
      {/* the lines cut out of the stamp, where the paper shows */}
      <SmallCuts colour="var(--stock)" edge={2.4} line={0.7} />
      {/* the ink at the size it has on the big stamp, so its flecks stay flecks */}
      <image href="/textures/stamp-ink.png" x="-60" y="-280" width="600" height="692" preserveAspectRatio="none" />
      <polygon points={HEX} fill="none" stroke="currentColor" strokeWidth="2.2" strokeOpacity="0.55" transform={`translate(4 ${(HEX_H / 2) * 0.08}) scale(0.92)`} />
      {split && <line x1="0" y1={HEX_Q * 3} x2="100" y2={HEX_Q} stroke="currentColor" strokeWidth="4" />}
      {hexLetters(parts, Infinity, 15).map((l, i) => <text key={i} x={l.x} y={l.y} fontSize={l.f} textAnchor={l.anchor} className="font-display font-black">{l.g}</text>)}
    </svg>
  )
}

/** Without a film to go by, a stamp's misses follow from its grade. */
const seedOf = (grade: string | null | undefined) => [...(grade ?? '')].reduce((n, c) => n * 31 + c.charCodeAt(0), 7)

/**
 * A big grade, stamped on a ticket. The printed hexagon never moves; `seed` (the film's id) sets how each stamp misses
 * it, the same way every time. The letters are `font` px high in a hexagon 276px wide.
 */
export function GradeStamp({ grade, seed = seedOf(grade), font = 96, size = 'lg', className }: { grade: string | null | undefined; seed?: number; font?: number; size?: StampSize; className?: string }) {
  const id = useId(), parts = gradeParts(grade), split = parts.length > 1, small = size === 'sm'
  const colours = inks(parts)
  const strike = (n: number, off: number, deg: number) =>
    `translate(${(miss(seed, n) * off).toFixed(2)} ${(miss(seed, n + 1) * off).toFixed(2)}) rotate(${(miss(seed, n + 2) * deg).toFixed(2)} 50 ${HEX_H / 2})`
  // where a strike's ink took, turned end for end on some; `least` is how much takes even in its flecks
  const worn = (name: string, turn: boolean, least = 0) => (
    <mask id={id + name} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height={HEX_H} style={{ maskType: 'alpha' }}>
      <image href="/textures/stamp-worn.png" width="100" height={HEX_H} preserveAspectRatio="none" transform={turn ? `rotate(180 50 ${HEX_H / 2})` : undefined} />
      {least > 0 && <rect width="100" height={HEX_H} fillOpacity={least} />}
    </mask>
  )
  return (
    <svg role="img" aria-label={`Grade: ${parts.join(' / ') || 'none'}`} viewBox={`0 0 100 ${HEX_H}`} fill="currentColor"
      className={cn('isolate h-[318px] w-[276px] shrink-0 overflow-visible text-ink', className)}>
      {worn('ink', false)}
      {worn('type', true, 0.75)}
      <mask id={`${id}face`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height={HEX_H} style={{ maskType: small ? 'luminance' : 'alpha' }}>
        {small ? <>
          {/* a small stamp is cut with fewer, bolder lines */}
          <rect width="100" height={HEX_H} fill="#fff" />
          <SmallCuts colour="#000" edge={1.9} line={1} />
          {/* placed at 10 times its size and scaled back: Safari draws the art at the size given, and would blur it */}
        </> : <image href={APERTURE_ART} x="-750" width="2500" height={HEX_H * 10} transform="scale(0.1)" />}
      </mask>
      <PrintedHexagon size={size} />
      {(split ? [UPPER_HALF, LOWER_HALF] : [HEX]).map((shape, i) => (
        <g key={i} transform={strike(61 + i * 5, 1.15, 1.5)} className="mix-blend-multiply">
          <g mask={`url(#${id}ink)`}>
            <polygon points={shape} fill={colours[i]} mask={`url(#${id}face)`} />
          </g>
        </g>
      ))}
      <g transform={strike(75, 1, 1.5)}>
        <g mask={`url(#${id}type)`}>
          {split && <line x1="0" y1={HEX_Q * 3} x2="100" y2={HEX_Q} stroke="currentColor" strokeWidth={{ sm: 2.4, md: 1.8, lg: 1.1 }[size]} />}
          {hexLetters(parts, font / 2.76).map((l, i) => <text key={i} x={l.x} y={l.y} fontSize={l.f} textAnchor={l.anchor} className="font-display font-black">{l.g}</text>)}
        </g>
      </g>
    </svg>
  )
}

/** The printed hexagon with nothing stamped on it, only `children` set small in the middle. */
export function BlankStamp({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative flex h-[318px] w-[276px] items-center justify-center text-ink', className)}>
      <svg aria-hidden viewBox={`0 0 100 ${HEX_H}`} className="absolute inset-0 size-full overflow-visible">
        <PrintedHexagon />
      </svg>
      {children}
    </div>
  )
}

/** The stamp on small tickets: letters as large as fit, and at `sm` one printed line. */
export function GradeStampSmall({ grade, seed, size = 'sm', className }: { grade: string | null | undefined; seed?: number; size?: 'sm' | 'md'; className?: string }) {
  return <GradeStamp grade={grade} seed={seed} font={118} size={size} className={className} />
}

/** How far (em) to move a letter so that its ink is centred, not the uneven space the font leaves around it. */
const INK_LEAN: Record<string, number> = { B: -0.004, C: -0.003, D: -0.003, F: -0.01 }

/** The same stamps cut low and wide, for a grade on one line. `className` gives the font size; `pad` the room around it; `scale` enlarges its edges and engraving, for the share cards; `small` leaves out the inner printed line. */
export function GradeStampWide({ grade, seed = seedOf(grade), className, pad = 'px-8 py-3', scale: k = 1, small, style }: { grade: string | null | undefined; seed?: number; className?: string; pad?: string; scale?: number; small?: boolean; style?: React.CSSProperties }) {
  const parts = gradeParts(grade), split = parts.length > 1, [a, b] = inks(parts)
  // a letter on its own gets a narrower stamp: on the big ones its aperture is smaller, so colour still shows either side,
  // and all of them miss sideways by half as much, or the letter and the colour could drift visibly apart
  const lone = !split && parts[0]?.length === 1, sideways = lone ? 0.5 : 1, opening = lone && !small ? 4.75 : 6.25
  // the low hexagon's corners, `d` px in from its edge all round
  const pts = (d: number) => {
    const tip = `${d * 1.12}px`, c = `calc(min(${22.4 * k}px, 0.36em) + ${d * 0.62}px)`
    return `${tip} 50%, ${c} ${d}px, calc(100% - ${c}) ${d}px, calc(100% - ${tip}) 50%, calc(100% - ${c}) calc(100% - ${d}px), ${c} calc(100% - ${d}px), ${tip} 50%`
  }
  const strike = (n: number, off: number, deg: number, from = 0) =>
    `translate(${(from + miss(seed, n) * off * sideways).toFixed(3)}em, ${(miss(seed, n + 1) * off).toFixed(3)}em) rotate(${(miss(seed, n + 2) * deg).toFixed(2)}deg)`
  const WORN = 'url(/textures/stamp-worn.png)'
  const worn = { maskImage: WORN, maskSize: `${276 * k}px`, maskPosition: `${-40 * k}px ${-150 * k}px` }
  const box = cn('absolute inset-0 flex items-center justify-center', pad), padding = style?.padding
  const line = (d: number, w: number, c: string) => <span key={d} aria-hidden className={cn('absolute inset-0', c)} style={{ clipPath: `polygon(evenodd, ${pts(d * k)}, ${pts((d + w) * k)})` }} />
  return (
    <div className={cn('relative isolate flex w-fit items-center justify-center text-ink', pad, className)} style={style}>
      {line(0, small ? 1.6 : 1.8, 'bg-ink/70')}
      {!small && line(5, 0.9, 'bg-ink/70')}
      <div aria-hidden className={cn(box, 'overflow-hidden text-transparent mix-blend-multiply')} style={{ clipPath: `polygon(${pts(0)})`, padding, transform: strike(61, 0.035, 1), ...worn }}>
        {/* the grade again, unseen, so the second colour starts at its slash */}
        <div className={cn(box, 'isolate')} style={{ backgroundColor: a, padding, maskImage: `url(${APERTURE_ART})`, maskSize: `${opening}em auto`, maskPosition: 'center', maskRepeat: 'no-repeat' }}><GradeLine grade={grade} after={split ? b : undefined} /></div>
      </div>
      <div style={{ transform: strike(75, 0.03, 1.1, lone ? INK_LEAN[parts[0]] ?? 0 : 0), ...worn, maskImage: `linear-gradient(rgb(0 0 0 / 0.75) 0 0), ${WORN}`, maskSize: `auto, ${276 * k}px` }}><GradeLine grade={grade} /></div>
    </div>
  )
}

/** A split grade written on one line with a thick slash (A / A–), for wide, short spaces. `after` colours the ground from the slash rightward, in a clipped parent. */
export function GradeLine({ grade, className, after }: { grade: string | null | undefined; className?: string; after?: string }) {
  const parts = gradeParts(grade)
  return (
    <p className={cn('flex items-center font-display font-black leading-none whitespace-nowrap', className)}>
      <span className="sr-only">Grade: {parts.join(' / ') || 'none'}</span>
      {parts.length ? parts.map((p, i) => (
        <span key={i} aria-hidden className="flex items-center">
          {i > 0 && (
            <span className="relative mx-[0.22em] inline-block h-[0.74em] w-[0.15em]">
              {after && <span className="absolute -inset-y-[2em] left-1/2 -z-20 w-[20em] origin-left -skew-x-[20deg]" style={{ backgroundColor: after }} />}
              <span className="absolute inset-0 -skew-x-[20deg] bg-current" />
            </span>
          )}
          {displayGrade(p)}
        </span>
      )) : <span aria-hidden>—</span>}
    </p>
  )
}

// ── Headings, links, logo ────────────────────────────────────────────────────

export function SectionHeading({ kicker, title, action, id }: { kicker?: string; title: string; action?: React.ReactNode; id?: string }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        {kicker ? <p className="text-xs uppercase tracking-ticket text-muted-foreground">{kicker}</p> : null}
        <h2 id={id} className="font-display text-4xl font-black uppercase leading-none text-balance md:text-5xl">{title}</h2>
      </div>
      {action}
    </div>
  )
}

/** A heading followed by a dashed rule to the edge, for groups within a section. */
export function RuleHeading({ children, className, as: As = 'h3' }: { children: React.ReactNode; className?: string; as?: 'h2' | 'h3' }) {
  return (
    <As className={cn('flex items-center gap-4 font-display text-3xl font-black uppercase leading-none', className)}>
      {children}
      <span aria-hidden className="h-px flex-1 border-t border-dashed border-foreground/35" />
    </As>
  )
}

const pillBase = 'inline-flex w-fit items-center gap-1.5 rounded-full border px-4 py-2 text-xs uppercase tracking-ticket transition-colors touch-target'

/** Outlined pill; `onStock` for use on a ticket. */
export function PillLink({ href, children, onStock, external }: { href: string; children: React.ReactNode; onStock?: boolean; external?: boolean }) {
  const cls = cn(
    pillBase,
    onStock
      ? 'border-ink text-ink hover:bg-ink hover:text-stock'
      : 'border-foreground/60 text-foreground hover:bg-foreground hover:text-background',
  )
  if (external) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{children}</a>
  return <Link href={href} className={cls}>{children}</Link>
}

export function pillClass(onStock?: boolean) {
  return cn(
    pillBase,
    onStock
      ? 'border-ink text-ink hover:bg-ink hover:text-stock'
      : 'border-foreground/60 text-foreground hover:bg-foreground hover:text-background',
  )
}

/** The site's logo: the gold hexagon with a stepped RP in Big Shoulders, as in the browser tab icon. The classic serif mark stays at /brand/hex-mark.svg. */
export function HexMark({ className }: { className?: string }) {
  return <Image src="/brand/hex-mark-stepped.svg" alt="" width={392} height={448} priority className={cn('h-9 w-auto', className)} />
}
