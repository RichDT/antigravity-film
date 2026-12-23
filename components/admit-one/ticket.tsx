import Link from 'next/link'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { gradeStock } from '@/lib/grade-tints'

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
export function Ticket({ children, stub, className, bodyClassName, grade, sideFrom = 'md' }: { sideFrom?: 'md' | 'lg'; children: React.ReactNode; stub: React.ReactNode; className?: string; bodyClassName?: string; grade?: string | null }) {
  const tint = gradeStock(grade)
  const side = STUB_SIDE[sideFrom]
  return (
    <article className={cn('stock flex flex-col rounded-[22px]', side.row, className)}>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-6 p-6 md:p-10", bodyClassName)}>{children}</div>
      {/* the stub prints on the grade's colour of stock, when grade colours are on (lib/grade-tints.ts) */}
      <div style={tint ? { backgroundColor: tint } : undefined}
        className={cn('relative flex flex-col justify-between gap-6 rounded-b-[22px] border-t-2 border-dashed border-perforation p-6 md:p-10', side.stub)}>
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
 * A grade on a small stub, by the stub's own shape: a split grade is set on the diagonal while the stub is
 * taller than it is wide, and on one line once it is wider than tall. The stub must be a size container
 * ([container-type:size], with its size set from outside and even padding) for its shape to be read; without one, the grade is on one line.
 */
export function StubGrade({ grade, className, splitClassName }: { grade: string | null | undefined; className?: string; splitClassName?: string }) {
  if (gradeParts(grade).length < 2) return <GradeLine grade={grade} className={className} />
  return (
    <>
      <GradeLine grade={grade} className={cn(className, '[@container_(max-aspect-ratio:1/1)]:hidden')} />
      <GradeMark grade={grade} splitClassName={cn('hidden [@container_(max-aspect-ratio:1/1)]:block', splitClassName)} />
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
const K = 2 + Math.SQRT2 // a half's distance to its corner plus its distance to the diagonal, per unit of inset

/**
 * How far a half of a split grade reaches toward the diagonal, in em: the largest sum of across and
 * down (top-left half) or across and up (bottom-right half) from its own corner to any of its ink.
 */
function reach(g: string, corner: 'top-left' | 'bottom-right') {
  if (g.length < 2) return LETTER + CAP
  // top-left: the letter's foot or the end of its mark; bottom-right: the letter's head, farthest from the corner
  return corner === 'top-left' ? Math.max(LETTER + CAP, PAIR + MARK_LOW) : PAIR + CAP
}

/**
 * The two halves of a split grade on a diagonal across a square. Both halves share one size (at most `max`, in hundredths of the square), set so
 * the tighter half keeps a clear margin; each half then sits as far from its corner as from the
 * diagonal, so the spacing is even all round and nothing touches the line. Fills its (square) parent.
 */
export function SplitGrade({ parts, margin = 7, stroke = 2.5, solid = false, max = Infinity }: { parts: string[]; margin?: number; stroke?: number; solid?: boolean; max?: number }) {
  const [a, b] = parts.map(displayGrade)
  const ra = reach(a, 'top-left'), rb = reach(b, 'bottom-right')
  const f = Math.min(max, (100 - margin * K) / Math.max(ra, rb))
  const pa = (100 - ra * f) / K, pb = (100 - rb * f) / K
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible" fill="currentColor">
      <line x1="2" y1="98" x2="98" y2="2" stroke="currentColor" strokeOpacity={solid ? 1 : 0.55} strokeWidth={stroke} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <text x={pa} y={pa + CAP * f} fontSize={f}>{a}</text>
      <text x={100 - pb} y={100 - pb} fontSize={f} textAnchor="end">{b}</text>
    </svg>
  )
}

/**
 * The grade as the card prints it. A split grade (e.g. A//A-) is never shrunk onto
 * one line: a diagonal halves the grade's square, the first grade sits above it
 * at top left and the second below it at bottom right.
 * `className` sizes it: give a font size for a single grade, and a width for a split
 * one (the split fills a square of that width).
 */
export function GradeMark({ grade, className, splitClassName, splitMax }: { grade: string | null | undefined; className?: string; splitClassName?: string; splitMax?: number }) {
  const parts = gradeParts(grade)
  if (parts.length < 2) {
    return (
      <p className={cn('font-display font-black leading-[0.85] whitespace-nowrap', className)}>
        <span className="sr-only">Grade: </span>
        {parts[0] ? displayGrade(parts[0]) : '—'}
      </p>
    )
  }
  return (
    <div
      role="img"
      aria-label={`Grade: ${parts.join(' / ')}`}
      className={cn('relative aspect-square font-display font-black', splitClassName)}
    >
      <SplitGrade parts={parts} margin={5} max={splitMax} />
    </div>
  )
}

// A point-up hexagon 100 wide: its corners, and the corner-to-corner diagonal (lower left to upper right)
const HEX_H = 200 / Math.sqrt(3), HEX_Q = HEX_H / 4, SLOPE = 1 / Math.sqrt(3)
const HEX = `50,0 100,${HEX_Q} 100,${HEX_Q * 3} 50,${HEX_H} 0,${HEX_Q * 3} 0,${HEX_Q}`

/**
 * A small grade in a hexagon of its own colour, for lists. A split grade is halved corner to corner, each half in
 * its letter's colour, both letters at one size and as far from the diagonal as from the hexagon's edge.
 */
export function HexGrade({ grade, className = 'h-[46px] w-10' }: { grade: string | null | undefined; className?: string }) {
  const parts = gradeParts(grade)
  const [a, b] = parts.map(displayGrade)
  const text = 'font-display font-black'
  let body: React.ReactNode
  if (parts.length < 2) {
    body = <>
      <polygon points={HEX} fill={gradeStock(grade) ?? 'var(--stock)'} />
      <text x="50" y={HEX_H / 2 + CAP * 25} fontSize="50" textAnchor="middle" className={text}>{a ?? '–'}</text>
    </>
  } else {
    // measured along the vertical, where a half is HEX_H / 2 deep: how much of it each grade's ink takes, in em
    const depth = (g: string) => g.length < 2 ? CAP + LETTER * SLOPE : MARK_LOW + PAIR * SLOPE
    const m = 5.5, f = (HEX_H / 2 - 2 * m) / Math.max(depth(a), depth(b))
    // each grade sits on the line through the centre at right angles to the diagonal
    const place = (g: string, sign: 1 | -1) => {
      const w = (g.length < 2 ? LETTER : PAIR) * f, spare = (HEX_H / 2 - depth(g) * f) / 2
      // distance out from the centre that puts the ink `spare` from the hexagon's edge
      const d = (HEX_H / 2 - spare - (CAP * f) / 2 - (w / 2) * SLOPE) / (2 * SLOPE)
        + (sign > 0 && g.length > 1 ? ((CAP - MARK_LOW) * f) / (2 * SLOPE) : 0)
      return { x: 50 + sign * d * 0.5 - w / 2, y: HEX_H / 2 + sign * d * (Math.sqrt(3) / 2) + (CAP * f) / 2 }
    }
    const pa = place(a, -1), pb = place(b, 1)
    body = <>
      <polygon points={HEX} fill={gradeStock(parts[0]) ?? 'var(--stock)'} />
      <polygon points={`0,${HEX_Q * 3} 100,${HEX_Q} 100,${HEX_Q * 3} 50,${HEX_H}`} fill={gradeStock(parts[1]) ?? 'var(--stock)'} />
      <line x1="0" y1={HEX_Q * 3} x2="100" y2={HEX_Q} stroke="currentColor" strokeWidth="5" />
      <text x={pa.x} y={pa.y} fontSize={f} className={text}>{a}</text>
      <text x={pb.x} y={pb.y} fontSize={f} className={text}>{b}</text>
    </>
  }
  return (
    <svg role="img" aria-label={`Grade: ${parts.join(' / ') || 'none'}`} viewBox={`0 0 100 ${HEX_H}`} fill="currentColor" className={cn('shrink-0 text-ink', className)}>
      {body}
    </svg>
  )
}

/**
 * The hero ticket's grade: a hexagonal stamp in the grade's colour, pressed onto the rose stub around `children`.
 * `wide` stretches it into a low hexagon for a grade set on one line.
 */
export function GradeStamp({ grade, wide, children, className }: { grade: string | null | undefined; wide?: boolean; children: React.ReactNode; className?: string }) {
  const fill = gradeStock(grade)
  // the low hexagon's points narrow with each inset, so the rule stays level with the edge
  const hex = (inset: number) => {
    const c = `${22.4 - inset * 0.45}px`
    return wide ? `polygon(0% 50%, ${c} 0%, calc(100% - ${c}) 0%, 100% 50%, calc(100% - ${c}) 100%, ${c} 100%)` : undefined
  }
  return (
    <div className={cn('relative flex items-center justify-center', className)}>
      {/* the stamp's block of colour, with a fine rule just inside its edge */}
      {fill && (
        <span aria-hidden className="absolute inset-0">
          {([[0, fill], [7, 'color-mix(in srgb, var(--ink) 50%, transparent)'], [8.5, fill]] as const).map(([inset, color]) => (
            <span key={inset} className="absolute clip-hexagon" style={{ inset, backgroundColor: color, clipPath: hex(inset) }} />
          ))}
        </span>
      )}
      <div className="relative">{children}</div>
    </div>
  )
}

/** A split grade written on one line with a thick slash (A / A–), for wide, short spaces. */
export function GradeLine({ grade, className }: { grade: string | null | undefined; className?: string }) {
  const parts = gradeParts(grade)
  return (
    <p className={cn('flex items-center font-display font-black leading-none whitespace-nowrap', className)}>
      <span className="sr-only">Grade: {parts.join(' / ') || 'none'}</span>
      {parts.length ? parts.map((p, i) => (
        <span key={i} aria-hidden className="flex items-center">
          {i > 0 && <span className="mx-[0.22em] inline-block h-[0.74em] w-[0.15em] -skew-x-[20deg] bg-current" />}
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

/** The gold hexagon RP mark (the site's logo, as in the favicon). */
export function HexMark({ className }: { className?: string }) {
  return <Image src="/brand/hex-mark.svg" alt="" width={392} height={448} priority className={cn('h-9 w-auto', className)} />
}
