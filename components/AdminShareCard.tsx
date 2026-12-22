'use client'
import { gradeStock } from '@/lib/grade-tints'

import { useRef, useState, useEffect, useLayoutEffect } from 'react'
import Link from 'next/link'
import { AdminHeader } from '@/components/admin/AdminHeader'
import { Download, Share2, Check, Loader2, Film } from 'lucide-react'
import { toPng } from 'html-to-image'

interface FilmShareData {
  id: number
  title: string
  year: number
  grade: string
  reviewText: string
  directors: string[]
  writers: string[]
  rank?: number
}

// Split grades (e.g. "C-//D+") are shown whole: never rounded to one side.
function gradeParts(grade: string): string[] {
  return grade.split('//').map(g => g.trim()).filter(Boolean)
}

function gradeDisplay(grade: string): string {
  return gradeParts(grade).join(' // ')
}

// Joins the last two words with a non-breaking space so a single word can
// never be stranded alone on the final wrapped line of a title.
function preventOrphan(text: string): string {
  const words = text.split(' ')
  if (words.length <= 2) return text
  return words.slice(0, -1).join(' ') + ' ' + words[words.length - 1]
}

// Keeps a short opening word ("A", "The") with the word after it.
function preventLoneOpener(text: string): string {
  return text.replace(/^(\S{1,3}) (?=\S+ )/, '$1\u00a0')
}

function joinNames(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  // the Oxford comma, as everywhere on the site (formatNamesList)
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

// ─── Full-size download card (1080 × 1350 px, inline styles only) ─────────────
// This is the single source of truth — used for both preview (scaled down) and download.
// Admit One, as on the original share card: rose ticket stock on oxblood, the title in
// Big Shoulders Display, Dir./Wri. on dotted rows, the quote, then the perforated stub
// with the grade. A split grade sits on a diagonal, never shrunk onto one line.

const INK = '#3a1418'
const STOCK = '#f2dccf'
const DISPLAY = "var(--font-big-shoulders), 'Big Shoulders Display', Impact, sans-serif"
const MONO = "var(--font-plex-mono), 'IBM Plex Mono', monospace"
const SITE = 'richpicks.app'

function minus(g: string) { return g.replace(/-/g, '–') }

/** Plain text for the quote: drops *italic* markers and trims to whole words. */
function quoteExcerpt(text: string, max = 190): string {
  const plain = text.replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim()
  if (plain.length <= max) return plain
  return plain.slice(0, max).replace(/\s\S*$/, '') + '…'
}

/** The title's starting size: 200px, with long titles stepped down to stay within a few lines. */
function titleSize(title: string, scale = 1): number {
  const n = title.length
  return Math.round((n <= 10 ? 200 : n <= 18 ? 170 : n <= 28 ? 140 : n <= 40 ? 116 : 96) * scale)
}

/**
 * The card's title, fitted by measuring the rendered lines: it steps down from its starting size until
 * no line passes `maxWidth` and the ticket's contents stay clear of the perforation. The last two words stay together
 * unless that would cost more than a fifth of the size; then they may break.
 */
function CardTitle({ title, start, maxWidth }: { title: string; start: number; maxWidth: number }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const [fit, setFit] = useState({ text: preventOrphan(title), size: start })
  useLayoutEffect(() => {
    let live = true
    const measure = () => {
      const el = ref.current
      if (!live || !el?.parentElement) return
      const box = el.parentElement
      const last = box.lastElementChild as HTMLElement
      // offsets are whole pixels, so a quote resting on the bottom margin can read 1px past it
      const room = box.offsetTop + box.clientHeight - parseFloat(getComputedStyle(box).paddingBottom)
      const tryFit = (text: string, min: number) => {
        el.textContent = text
        for (let size = start; size >= min; size -= 2) {
          el.style.fontSize = `${size}px`
          if (el.scrollWidth <= el.clientWidth && last.offsetTop + last.offsetHeight <= room + 2) return { text, size }
        }
        return null
      }
      const next = tryFit(preventOrphan(title), start * 0.8) ?? tryFit(preventLoneOpener(title), start * 0.7) ?? tryFit(title, 40) ?? { text: title, size: 40 }
      el.textContent = next.text
      el.style.fontSize = `${next.size}px`
      setFit(next)
    }
    measure()
    // the display face may still be loading on the first pass
    document.fonts.ready.then(measure)
    return () => { live = false }
  }, [title, start, maxWidth])
  return (
    <h2 ref={ref} style={{
      fontFamily: DISPLAY, fontVariationSettings: '"opsz" 72', fontWeight: 900, textTransform: 'uppercase',
      fontSize: fit.size, lineHeight: 0.86, letterSpacing: '-.005em', margin: '6px 0 0', width: maxWidth, maxWidth: '100%',
    }}>
      {fit.text}
    </h2>
  )
}

// Approximate advance widths in Big Shoulders Display Black, in em, for fitting the grade to the stub
const GLYPH_EM: Record<string, number> = { '+': 0.56, '–': 0.5 }
const SLASH_EM = 0.6 // the bar plus the space either side

/**
 * The grade as one line of type, sized to fill the stub. A split grade reads as written,
 * A / A–, with a thick slash so the slash is plainly part of the grade.
 */
function CardGrade({ grade, maxWidth, maxSize }: { grade: string; maxWidth: number; maxSize: number }) {
  const parts = gradeParts(grade).map(minus)
  if (!parts.length) parts.push('—')
  const em = parts.reduce((w, p) => w + [...p].reduce((x, ch) => x + (GLYPH_EM[ch] ?? 0.53), 0), 0) + SLASH_EM * (parts.length - 1)
  const size = Math.floor(Math.min(maxSize, maxWidth / em))
  return (
    <div style={{ display: 'flex', alignItems: 'center', fontFamily: DISPLAY, fontVariationSettings: '"opsz" 72', fontWeight: 900, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap' }}>
      {parts.map((p, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center' }}>
          {i > 0 && <span aria-hidden style={{ display: 'inline-block', width: '0.15em', height: '0.74em', margin: '0 0.22em', background: INK, transform: 'skewX(-20deg)' }} />}
          {p}
        </span>
      ))}
    </div>
  )
}

export type CardFormat = 'story' | 'post'
// Instagram sizes. A story keeps its content clear of the top and bottom ~250px, where the app draws its controls.
const FORMATS: Record<CardFormat, { w: number; h: number; pad: string; stub: number; quote: number; label: string; scale: number; quoteSize: number; titleWidth: number }> = {
  story: { w: 1080, h: 1920, pad: '230px 70px', stub: 330, quote: 300, label: 'Story', scale: 1.2, quoteSize: 31, titleWidth: 724 },
  post: { w: 1080, h: 1350, pad: '70px', stub: 300, quote: 190, label: 'Post', scale: 1, quoteSize: 27, titleWidth: 796 },
}

function DownloadCard({ film, format = 'story' }: { film: FilmShareData; format?: CardFormat }) {
  const F = FORMATS[format]
  const excerpt = quoteExcerpt(film.reviewText, F.quote)
  const rows: [string, string][] = []
  const dir = joinNames(film.directors), wri = joinNames(film.writers)
  if (dir && dir === wri) rows.push(['Dir. & Wri.', dir])
  else {
    if (dir) rows.push(['Dir.', dir])
    if (wri) rows.push(['Wri.', wri])
  }
  if (film.rank) rows.push(['Rank', `No. ${film.rank} of ${film.year}`])

  return (
    <div style={{
      width: F.w, height: F.h, background: INK, padding: F.pad,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: MONO, boxSizing: 'border-box',
    }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', background: STOCK, color: INK, borderRadius: 22, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, minHeight: 0, padding: '70px 72px 50px', display: 'flex', flexDirection: 'column', gap: 34 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, letterSpacing: '.3em', textTransform: 'uppercase', fontWeight: 500 }}>
            <span>Admit One</span><span>{film.year}</span>
          </div>
          <CardTitle key={format} title={film.title} start={titleSize(film.title, F.scale)} maxWidth={F.titleWidth} />
          {rows.length > 0 && (
            <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 14, fontSize: 26 }}>
              {rows.map(([k, v]) => (
                <div key={k} style={{ display: 'flex', gap: 16, alignItems: 'baseline' }}>
                  <dt style={{ textTransform: 'uppercase', letterSpacing: '.18em', fontSize: 20, opacity: 0.7, width: k.length > 5 ? 190 : 120, flex: 'none' }}>{k}</dt>
                  <dd style={{ margin: 0, flex: 1, borderBottom: '2px dotted rgba(58,20,24,.35)', paddingBottom: 8 }}>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {excerpt && (
            <p style={{ fontSize: F.quoteSize, lineHeight: 1.5, margin: 'auto 0 0' }}>&ldquo;{excerpt}&rdquo;</p>
          )}
        </div>

        {/* Perforation with punched notches */}
        <div style={{ position: 'relative', height: 0, borderTop: '4px dashed rgba(58,20,24,.45)', margin: '0 40px' }}>
          <span style={{ position: 'absolute', top: -38, left: -78, width: 72, height: 72, borderRadius: '50%', background: INK }} />
          <span style={{ position: 'absolute', top: -38, right: -78, width: 72, height: 72, borderRadius: '50%', background: INK }} />
        </div>

        <div style={{ height: F.stub, padding: '0 72px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: gradeStock(film.grade), borderRadius: '0 0 22px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
            <small style={{ fontFamily: MONO, fontWeight: 500, fontSize: 20, letterSpacing: '.3em', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>GRADE</small>
            <CardGrade grade={film.grade} maxWidth={430} maxSize={F.stub - 60} />
          </div>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12, fontSize: 24 }}>
            <span style={{ fontSize: 20, letterSpacing: '.25em', opacity: 0.7 }}>FULL REVIEW</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/hex-mark.svg" alt="" width={30} height={34} style={{ display: 'block' }} />
              {SITE}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Font embedding helper ────────────────────────────────────────────────────
// html-to-image resolves @font-face src URLs relative to window.location, but
// Next.js/Turbopack serves fonts with relative paths like "../media/xxx.woff2"
// that are relative to the CSS chunk URL — so the fetch fails and the PNG falls
// back to a system font. This function correctly resolves and embeds the font.

async function buildCardFontEmbedCSS(): Promise<string> {
  const parts: string[] = []

  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList
    try { rules = sheet.cssRules } catch { continue }

    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue
      const family = rule.style.fontFamily.replace(/['"]/g, '').trim()
      if (!/Big.Shoulders|IBM.Plex.Mono/i.test(family)) continue

      const src = rule.style.getPropertyValue('src')
      const match = src.match(/url\(['"]?([^'")\s]+)['"]?\)/)
      if (!match) continue

      const resolvedUrl = new URL(match[1], sheet.href || window.location.href).href
      try {
        const resp = await fetch(resolvedUrl)
        const blob = await resp.blob()
        const dataUrl = await new Promise<string>((res, rej) => {
          const reader = new FileReader()
          reader.onload = () => res(reader.result as string)
          reader.onerror = rej
          reader.readAsDataURL(blob)
        })
        parts.push(rule.cssText.replace(match[0], `url(${dataUrl})`))
      } catch { /* skip unreachable variants */ }
    }
  }

  return parts.join('\n')
}

// ─── Page shell ───────────────────────────────────────────────────────────────

export default function AdminShareCard({ film }: { film: FilmShareData }) {
  const downloadRef = useRef<HTMLDivElement>(null)
  const previewContainerRef = useRef<HTMLDivElement>(null)
  const [downloading, setDownloading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [format, setFormat] = useState<CardFormat>('story')
  const F = FORMATS[format]
  // Scale the 1080px-wide card to fill the preview container
  const [previewScale, setPreviewScale] = useState(0.315)

  useEffect(() => {
    if (!previewContainerRef.current) return
    const measure = () => {
      if (!previewContainerRef.current) return
      setPreviewScale(previewContainerRef.current.clientWidth / 1080)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(previewContainerRef.current)
    return () => ro.disconnect()
  }, [])

  async function handleDownload() {
    if (!downloadRef.current) return
    setDownloading(true)
    try {
      const fontEmbedCSS = await buildCardFontEmbedCSS()
      const dataUrl = await toPng(downloadRef.current, { cacheBust: true, pixelRatio: 1, fontEmbedCSS })
      const a = document.createElement('a')
      a.download = `${film.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${film.year}-${format}.png`
      a.href = dataUrl
      a.click()
    } catch (err) {
      console.error('PNG export failed:', err)
    }
    setDownloading(false)
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const displayGrade = gradeDisplay(film.grade)

  return (
    <div className="container max-w-3xl mx-auto px-4 py-12">
      <AdminHeader icon={Film} title="Share Asset" active="share"
        sub={<>Instagram story and post cards for <span className="text-foreground font-medium">{film.title}</span></>}
        navEnd={<Link href={`/film/${film.id}`} className="ml-auto px-1 py-1.5 text-xs text-accent hover:underline">View Film Page →</Link>} />

      <div className="grid md:grid-cols-2 gap-8 items-start">
        {/* Preview — the actual DownloadCard scaled to fit */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Preview</p>
            <div role="radiogroup" aria-label="Card format" className="flex rounded-full border border-border p-0.5 text-[11px] uppercase tracking-[0.14em]">
              {(['story', 'post'] as CardFormat[]).map(k => (
                <button key={k} role="radio" aria-checked={format === k} onClick={() => setFormat(k)}
                  className={`rounded-full px-3 py-1 transition-colors ${format === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}>
                  {FORMATS[k].label}
                </button>
              ))}
            </div>
          </div>
          {/*
            Container holds the card's exact aspect ratio (story 1080:1920, post 1080:1350).
            The DownloadCard is scaled down so its 1080px width matches the container width.
            overflow:hidden clips the untransformed layout space.
          */}
          <div
            ref={previewContainerRef}
            style={{
              width: '100%',
              aspectRatio: `${F.w} / ${F.h}`,
              position: 'relative',
              overflow: 'hidden',
              borderRadius: 12,
              border: '1px solid rgba(212,175,55,0.2)',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{
              position: 'absolute', top: 0, left: 0,
              transform: `scale(${previewScale})`,
              transformOrigin: 'top left',
            }}>
              <div ref={downloadRef}>
                <DownloadCard film={film} format={format} />
              </div>
            </div>
          </div>
        </div>

        {/* Actions + details */}
        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Export</p>
            <div className="space-y-2">
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="w-full flex items-center gap-3 px-4 py-3 btn-gold disabled:opacity-60 disabled:cursor-not-allowed rounded-md transition-all"
              >
                {downloading
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Download className="w-4 h-4" />}
                {downloading ? 'Generating…' : `Download PNG · ${F.w} × ${F.h}`}
              </button>
              <button
                onClick={handleCopyLink}
                className="w-full flex items-center gap-3 px-4 py-3 bg-secondary/60 hover:bg-secondary text-foreground rounded-md transition-all text-sm"
              >
                {copied ? <Check className="w-4 h-4 text-primary" /> : <Share2 className="w-4 h-4" />}
                {copied ? 'Link copied!' : 'Copy share link'}
              </button>
            </div>
          </div>

          <div className="border-t border-border pt-6">
            <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Card Details</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Film</span>
                <span className="font-medium text-foreground">{film.title}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Year</span>
                <span className="font-medium">{film.year}</span>
              </div>
              {film.grade && (
                <div className="flex justify-between items-center gap-4">
                  <span className="text-muted-foreground">Grade</span>
                  <span className="font-medium text-sm">{displayGrade}</span>
                </div>
              )}
              {film.directors.length > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Director</span>
                  <span className="font-medium text-right max-w-[60%]">{joinNames(film.directors)}</span>
                </div>
              )}
              {film.writers.length > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Writer</span>
                  <span className="font-medium text-right max-w-[60%]">{joinNames(film.writers)}</span>
                </div>
              )}
              {film.rank && (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Rank</span>
                  <span className="font-medium text-primary">#{film.rank} of {film.year}</span>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <p className="text-xs text-muted-foreground leading-relaxed">
              {format === 'story'
                ? <>Sized for an Instagram story: <span className="text-foreground font-medium">1080 × 1920 px</span> (9:16). The top and bottom are left clear for Instagram’s own controls.</>
                : <>Sized for an Instagram post: <span className="text-foreground font-medium">1080 × 1350 px</span> (4:5).</>}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
