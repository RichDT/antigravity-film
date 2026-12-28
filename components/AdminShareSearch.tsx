'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { AdminHeader } from '@/components/admin/AdminHeader'
import { HexIcon } from '@/components/admit-one/hex-icon'
import { HexGrade } from '@/components/admit-one/ticket'
import { useLinkStatus } from 'next/link'
import Link from '@/components/site-link'
import { cn } from '@/lib/utils'
import { Search, Share2, Film, Loader2 } from 'lucide-react'

interface FilmResult {
  film_id: number
  title: string
  release_year: number | null
  grade: string | null
}

/** A result's share icon, turning while its card loads. */
function ShareIcon() {
  const { pending } = useLinkStatus()
  return pending ? <Loader2 className="w-4 h-4 text-ink-muted animate-spin" /> : <Share2 className="w-4 h-4 text-ink-muted" />
}

/**
 * Finds a film and opens its Share card. `overlay`: for use above a card already showing, where the results drop down over
 * the page instead of pushing it down; Escape or a click elsewhere closes them.
 */
export function ShareFilmSearch({ overlay }: { overlay?: boolean }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FilmResult[]>([])
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(true)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const latest = useRef('')
  const boxRef = useRef<HTMLDivElement>(null)

  const search = useCallback(async (q: string) => {
    latest.current = q
    if (q.length < 2) { setResults([]); setSearching(false); return }
    setSearching(true)
    try {
      const res = await fetch(`/api/admin/films-search?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      if (latest.current !== q) return // a newer search has started
      setResults(data.films || [])
    } catch {
      if (latest.current !== q) return
      setResults([])
    }
    setSearching(false)
  }, [])

  function handleChange(value: string) {
    setQuery(value)
    setOpen(true)
    setSearching(value.length >= 2)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => search(value), 280)
  }

  useEffect(() => () => { if (timeoutRef.current) clearTimeout(timeoutRef.current) }, [])

  useEffect(() => {
    if (!overlay) return
    const away = (e: PointerEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [overlay])

  const none = query.length >= 2 && !searching && results.length === 0
  return (
    <div ref={boxRef} className={overlay ? 'relative z-20' : undefined} onKeyDown={e => { if (overlay && e.key === 'Escape') setOpen(false) }}>
      <div className={cn('relative', !overlay && 'mb-6')}>
        <input
          type="text"
          value={query}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => setOpen(true)}
          autoFocus={!overlay}
          aria-label={overlay ? 'Find another film' : 'Search for a film'}
          className={cn('stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-4 pl-12', overlay ? 'py-2.5' : 'py-3.5 text-lg')}
          placeholder={overlay ? 'Find another film…' : 'Search for a film…'}
        />
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-muted" />
        {searching && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2"><div className="w-4 h-4 border-2 border-ink/30 border-t-ink rounded-full animate-spin" /></div>
        )}
      </div>

      {/* Results */}
      {open && results.length > 0 && (
        <div className={cn('space-y-2', overlay && 'absolute inset-x-0 top-full mt-2 max-h-[60vh] overflow-y-auto rounded-[14px] border border-border bg-background p-2 shadow-2xl')}>
          {results.map(film => {
            return (
              <Link
                key={film.film_id}
                href={`/admin/share/${film.film_id}`}
                className="stock flex items-center justify-between gap-3 px-4 py-3 rounded-[10px] hover:-translate-y-0.5 transition-transform group"
              >
                <div className="flex items-center gap-3">
                  <HexIcon icon={Film} size="sm" />
                  <div>
                    <span className="font-display text-xl font-black uppercase leading-none">
                      {film.title}
                    </span>
                    {film.release_year && (
                      <span className="text-muted-foreground text-sm ml-2">{film.release_year}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {film.grade ? <HexGrade grade={film.grade} /> : <span className="text-xs text-muted-foreground">no grade</span>}
                  <ShareIcon />
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {open && none && (
        <p className={cn('text-center text-muted-foreground text-sm', overlay ? 'absolute inset-x-0 top-full mt-2 rounded-[14px] border border-border bg-background p-4 shadow-2xl' : 'py-8')}>No films found matching &ldquo;{query}&rdquo;</p>
      )}

      {!overlay && query.length === 0 && (
        <p className="text-center text-muted-foreground text-sm py-12">
          Start typing to search the film database
        </p>
      )}
    </div>
  )
}

export default function AdminShareSearch() {
  return (
    <div className="container max-w-3xl mx-auto px-4 py-12">
      <AdminHeader icon={Share2} title="Share" sub="Generate an Instagram card for any reviewed film" active="share" />
      <ShareFilmSearch />
    </div>
  )
}
