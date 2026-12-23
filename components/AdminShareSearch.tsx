'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { AdminHeader } from '@/components/admin/AdminHeader'
import { HexIcon } from '@/components/admit-one/hex-icon'
import { HexGrade } from '@/components/admit-one/ticket'
import Link from 'next/link'
import { Search, Share2, Film } from 'lucide-react'

interface FilmResult {
  film_id: number
  title: string
  release_year: number | null
  grade: string | null
}

export default function AdminShareSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FilmResult[]>([])
  const [searching, setSearching] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); return }
    setSearching(true)
    try {
      const res = await fetch(`/api/admin/films-search?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      setResults(data.films || [])
    } catch {
      setResults([])
    }
    setSearching(false)
  }, [])

  function handleChange(value: string) {
    setQuery(value)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => search(value), 280)
  }

  useEffect(() => () => { if (timeoutRef.current) clearTimeout(timeoutRef.current) }, [])


  return (
    <div className="container max-w-3xl mx-auto px-4 py-12">
      <AdminHeader icon={Share2} title="Share" sub="Generate an Instagram card for any reviewed film" active="share" />

      {/* Search */}
      <div className="relative mb-6">
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={e => handleChange(e.target.value)}
            autoFocus
            className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-4 py-3.5 pl-12 text-lg"
            placeholder="Search for a film…"
          />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-muted" />
          {searching && (
            <div className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-ink/30 border-t-ink rounded-full animate-spin" />
          )}
        </div>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-2">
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
                  <Share2 className="w-4 h-4 text-ink-muted" />
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {query.length >= 2 && !searching && results.length === 0 && (
        <p className="text-center text-muted-foreground text-sm py-8">No films found matching &ldquo;{query}&rdquo;</p>
      )}

      {query.length === 0 && (
        <p className="text-center text-muted-foreground text-sm py-12">
          Start typing to search the film database
        </p>
      )}
    </div>
  )
}
