'use client'

import { useRef, useState, useEffect } from 'react'
import Link from 'next/link'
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

function joinNames(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} & ${names[1]}`
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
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

/** The card's title is 200px; long titles step down so they stay within a few lines. */
function titleSize(title: string): number {
  const longestWord = Math.max(...title.split(/\s+/).map(w => w.length))
  const n = title.length
  let size = n <= 10 ? 200 : n <= 18 ? 170 : n <= 28 ? 140 : n <= 40 ? 116 : 96
  // a single long word must still fit the 796px line (Big Shoulders caps ≈ 0.5em wide)
  size = Math.min(size, Math.floor(796 / (longestWord * 0.5)))
  return size
}

function CardGrade({ grade }: { grade: string }) {
  const parts = gradeParts(grade)
  if (parts.length < 2) {
    return <span style={{ fontFamily: DISPLAY, fontVariationSettings: '"opsz" 72', fontWeight: 900, fontSize: 250, lineHeight: 1 }}>{parts[0] ? minus(parts[0]) : '—'}</span>
  }
  // Diagonal split: first grade above the line at top left, second below it at bottom right
  const box = 236
  return (
    <div style={{ position: 'relative', width: box, height: box, fontFamily: DISPLAY, fontVariationSettings: '"opsz" 72', fontWeight: 900 }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
        <line x1="4" y1="96" x2="96" y2="4" stroke={INK} strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span style={{ position: 'absolute', left: 0, top: 0, fontSize: 132, lineHeight: 0.78 }}>{minus(parts[0])}</span>
      <span style={{ position: 'absolute', right: 0, bottom: 0, fontSize: 132, lineHeight: 0.78 }}>{minus(parts[1])}</span>
    </div>
  )
}

function DownloadCard({ film }: { film: FilmShareData }) {
  const excerpt = quoteExcerpt(film.reviewText)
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
      width: 1080, height: 1350, background: INK, padding: 70,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: MONO, boxSizing: 'border-box',
    }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', background: STOCK, color: INK, borderRadius: 22, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, minHeight: 0, padding: '70px 72px 50px', display: 'flex', flexDirection: 'column', gap: 34 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, letterSpacing: '.3em', textTransform: 'uppercase', fontWeight: 500 }}>
            <span>Admit One</span><span>{film.year}</span>
          </div>
          <h2 style={{
            fontFamily: DISPLAY, fontVariationSettings: '"opsz" 72', fontWeight: 900, textTransform: 'uppercase',
            fontSize: titleSize(film.title), lineHeight: 0.86, letterSpacing: '-.005em', margin: '6px 0 0',
          }}>
            {preventOrphan(film.title)}
          </h2>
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
            <p style={{ fontSize: 27, lineHeight: 1.5, margin: 'auto 0 0' }}>&ldquo;{excerpt}&rdquo;</p>
          )}
        </div>

        {/* Perforation with punched notches */}
        <div style={{ position: 'relative', height: 0, borderTop: '4px dashed rgba(58,20,24,.45)', margin: '0 40px' }}>
          <span style={{ position: 'absolute', top: -38, left: -78, width: 72, height: 72, borderRadius: '50%', background: INK }} />
          <span style={{ position: 'absolute', top: -38, right: -78, width: 72, height: 72, borderRadius: '50%', background: INK }} />
        </div>

        <div style={{ height: 300, padding: '0 72px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
            <small style={{ fontFamily: MONO, fontWeight: 500, fontSize: 20, letterSpacing: '.3em', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>GRADE</small>
            <CardGrade grade={film.grade} />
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
      a.download = `${film.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${film.year}.png`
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
      {/* Header */}
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-12 clip-hexagon bg-primary/30 flex items-center justify-center">
            <div className="clip-hexagon bg-primary/20 flex items-center justify-center" style={{ width: 'calc(100% - 3px)', height: 'calc(100% - 3px)' }}>
              <Film className="w-5 h-5 text-primary" />
            </div>
          </div>
          <div>
            <h1 className="font-serif text-2xl font-semibold text-foreground">Share Asset</h1>
            <p className="text-sm text-muted-foreground">
              Instagram-ready card for <span className="text-foreground font-medium">{film.title}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Admin nav */}
      <div className="flex gap-2 mb-8 text-sm flex-wrap">
        <Link href="/admin/add-review" className="px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary transition-all">
          Add Review
        </Link>
        <Link href="/admin/nominations" className="px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary transition-all">
          Nominations
        </Link>
        <Link href="/admin/winners" className="px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary transition-all">
          Winners
        </Link>
        <Link href="/admin/share" className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-medium">
          Share
        </Link>
        <Link href={`/film/${film.id}`} className="px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary transition-all ml-auto">
          View Film Page →
        </Link>
      </div>

      <div className="grid md:grid-cols-2 gap-8 items-start">
        {/* Preview — the actual DownloadCard scaled to fit */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Preview</p>
          {/*
            Container holds the exact aspect ratio (4:5 = 1080:1350).
            The DownloadCard is scaled down so its 1080px width matches the container width.
            overflow:hidden clips the untransformed layout space.
          */}
          <div
            ref={previewContainerRef}
            style={{
              width: '100%',
              aspectRatio: '4 / 5',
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
                <DownloadCard film={film} />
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
                className="w-full flex items-center gap-3 px-4 py-3 bg-primary hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed text-primary-foreground font-medium rounded-xl transition-all"
              >
                {downloading
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Download className="w-4 h-4" />}
                {downloading ? 'Generating…' : 'Download as PNG (1080 × 1350)'}
              </button>
              <button
                onClick={handleCopyLink}
                className="w-full flex items-center gap-3 px-4 py-3 bg-secondary/60 hover:bg-secondary text-foreground rounded-xl transition-all text-sm"
              >
                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Share2 className="w-4 h-4" />}
                {copied ? 'Link copied!' : 'Copy share link'}
              </button>
            </div>
          </div>

          <div className="border-t border-border pt-6">
            <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Card Details</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Film</span>
                <span className="font-medium text-foreground">{film.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Year</span>
                <span className="font-medium">{film.year}</span>
              </div>
              {film.grade && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Grade</span>
                  <span className="font-medium text-sm">{displayGrade}</span>
                </div>
              )}
              {film.directors.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Director</span>
                  <span className="font-medium text-right max-w-[60%]">{joinNames(film.directors)}</span>
                </div>
              )}
              {film.writers.length > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Writer</span>
                  <span className="font-medium text-right max-w-[60%]">{joinNames(film.writers)}</span>
                </div>
              )}
              {film.rank && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Rank</span>
                  <span className="font-medium text-primary">#{film.rank} of {film.year}</span>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-border pt-5">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Optimized for Instagram at <span className="text-foreground font-medium">1080 × 1350 px</span> (4:5 ratio). Works for feed posts; crop to 9:16 for Stories.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
