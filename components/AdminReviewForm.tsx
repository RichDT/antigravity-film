'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { pasteAsReviewMarkup } from '@/lib/paste-markup';
import { useRouter } from 'next/navigation'
import { AdminHeader } from '@/components/admin/AdminHeader'
import { QuoteField } from '@/components/admin/QuoteField'
import { SourcesEditor } from '@/components/admin/SourcesEditor'
import type { ReviewSource } from '@/lib/review-sources'
import { HexIcon } from '@/components/admit-one/hex-icon'
import { HexGrade } from '@/components/admit-one/ticket'
import {
  Trophy, Film, Star, User, Clapperboard, Camera, Music, Scissors, Sparkles,
  PenTool, Palette, Globe, FileText, Wand2, Brush, Volume2, Calendar, Check, Search, Plus, X,
  FileVideoCamera, UserStar, BookOpen, Theater, Shirt, MirrorRound, Piano, MicVocal, Headphones, SlidersHorizontal
} from 'lucide-react'

// Full grade scale including fractional grades and F variants
const GRADE_ROWS = [
  ['A+', 'A+//A', 'A', 'A//A-', 'A-', 'A-//B+'],
  ['B+', 'B+//B', 'B', 'B//B-', 'B-', 'B-//C+'],
  ['C+', 'C+//C', 'C', 'C//C-', 'C-', 'C-//D+'],
  ['D+', 'D+//D', 'D', 'D//D-', 'D-', 'D-//F+'],
  ['F+', 'F+//F', 'F', 'F//F-', 'F-'],
]

// Category groups matching Year page ordering
const CATEGORY_GROUPS = [
  {
    label: 'Film',
    icon: 'trophy',
    categories: [
      'Live-Action Feature',
      'International Feature',
      'Animated Feature',
      'Documentary',
    ],
  },
  {
    label: 'Directing & Editing',
    icon: 'clapperboard',
    categories: ['Directing', 'Editing'],
  },
  {
    label: 'Acting',
    icon: 'user',
    categories: [
      'Actor in a Leading Role',
      'Actress in a Leading Role',
      'Actor in a Supporting Role',
      'Actress in a Supporting Role',
    ],
  },
  {
    label: 'Writing',
    icon: 'pen',
    categories: ['Screenplay (Original)', 'Screenplay (Adapted)'],
  },
  {
    label: 'Visual',
    icon: 'camera',
    categories: ['Cinematography', 'Art Direction', 'Costuming', 'Make-Up & Hairstyling', 'Effects'],
  },
  {
    label: 'Sound & Music',
    icon: 'music',
    categories: ['Original Score', 'Original Song', 'Sound Mixing', 'Sound Editing'],
  },
]

const ICON_MAP: Record<string, any> = {
  trophy: Trophy, clapperboard: Clapperboard, user: User, pen: PenTool,
  camera: Camera, music: Music, scissors: Scissors, sparkles: Sparkles,
  palette: Palette, globe: Globe, file: FileText, wand: Wand2, brush: Brush, volume: Volume2,
  film: Film, filevideo: FileVideoCamera, userstar: UserStar, pentool: PenTool,
  bookopen: BookOpen, theater: Theater, shirt: Shirt, mirror: MirrorRound,
  piano: Piano, micvocal: MicVocal, headphones: Headphones, sliders: SlidersHorizontal,
}

const CATEGORY_ICONS: Record<string, string> = {
  'Live-Action Feature': 'film',
  'Live-Action Short': 'filevideo',
  'International Feature': 'globe',
  'Animated Feature': 'wand',
  'Animated Short': 'brush',
  'Documentary': 'file',
  'Directing': 'clapperboard',
  'Editing': 'scissors',
  'Actor in a Leading Role': 'userstar',
  'Actress in a Leading Role': 'userstar',
  'Actor in a Supporting Role': 'user',
  'Actress in a Supporting Role': 'user',
  'Screenplay (Original)': 'pentool',
  'Screenplay (Adapted)': 'bookopen',
  'Cinematography': 'camera',
  'Art Direction': 'theater',
  'Costuming': 'shirt',
  'Make-Up & Hairstyling': 'mirror',
  'Effects': 'sparkles',
  'Original Score': 'piano',
  'Original Song': 'micvocal',
  'Sound Mixing': 'sliders',
  'Sound Editing': 'headphones',
}

// Categories that require per-entry detail (person names / song titles)
const DETAIL_CATEGORIES = new Set([
  'Actor in a Leading Role',
  'Actress in a Leading Role',
  'Actor in a Supporting Role',
  'Actress in a Supporting Role',
  'Original Song',
  'Directing',
  'Editing',
  'Cinematography',
  'Original Score',
  'Screenplay (Original)',
  'Screenplay (Adapted)',
  'Art Direction',
  'Costuming',
  'Make-Up & Hairstyling',
])

function getDetailPlaceholder(category: string): string {
  if (category === 'Original Song') return 'Song title'
  if (category === 'Directing') return 'Director name'
  if (category === 'Editing') return 'Editor name'
  if (category === 'Cinematography') return 'Cinematographer name'
  if (category === 'Original Score') return 'Composer name'
  if (category.startsWith('Screenplay')) return 'Writer name'
  if (category === 'Art Direction') return 'Production designer name'
  if (category === 'Costuming') return 'Costume designer name'
  if (category === 'Make-Up & Hairstyling') return 'Designer name'
  return 'Actor name'
}

function getDetailLabel(category: string): string {
  if (category === 'Original Song') return 'Songs under consideration'
  if (category === 'Directing') return 'Directors under consideration'
  if (category === 'Editing') return 'Editors under consideration'
  if (category === 'Cinematography') return 'Cinematographers under consideration'
  if (category === 'Original Score') return 'Composers under consideration'
  if (category.startsWith('Screenplay')) return 'Writers under consideration'
  if (category === 'Art Direction') return 'Production designers under consideration'
  if (category === 'Costuming') return 'Costume designers under consideration'
  if (category === 'Make-Up & Hairstyling') return 'Designers under consideration'
  return 'Performances under consideration'
}

interface SelectedCategory {
  name: string
  details: string[] // actor names or song titles
}

interface FilmResult {
  film_id: number
  title: string
  release_year: number | null
}

export default function AdminReviewForm() {
  const router = useRouter()

  // Form state
  const [filmTitle, setFilmTitle] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())
  const [grade, setGrade] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [pullQuote, setPullQuote] = useState('')
  const [sources, setSources] = useState<ReviewSource[]>([])
  const reviewRef = useRef<HTMLTextAreaElement>(null)
  const [selectedCategories, setSelectedCategories] = useState<SelectedCategory[]>([])

  // UI state
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  // Autocomplete state
  const [filmResults, setFilmResults] = useState<FilmResult[]>([])
  const [showFilmDropdown, setShowFilmDropdown] = useState(false)
  const [searchingFilms, setSearchingFilms] = useState(false)
  const filmInputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
          filmInputRef.current && !filmInputRef.current.contains(e.target as Node)) {
        setShowFilmDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Film autocomplete search
  const searchFilms = useCallback(async (q: string) => {
    if (q.length < 2) {
      setFilmResults([])
      setShowFilmDropdown(false)
      return
    }
    setSearchingFilms(true)
    try {
      const res = await fetch(`/api/admin/films-search?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      setFilmResults(data.films || [])
      setShowFilmDropdown(true)
    } catch {
      setFilmResults([])
    }
    setSearchingFilms(false)
  }, [])

  function handleFilmInputChange(value: string) {
    setFilmTitle(value)
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    searchTimeoutRef.current = setTimeout(() => searchFilms(value), 300)
  }

  function selectFilm(film: FilmResult) {
    setFilmTitle(film.title)
    if (film.release_year) setYear(film.release_year)
    setShowFilmDropdown(false)
  }

  // Category toggle
  function toggleCategory(categoryName: string) {
    setSelectedCategories(prev => {
      const exists = prev.find(c => c.name === categoryName)
      if (exists) return prev.filter(c => c.name !== categoryName)
      // If it's a detail category, start with one empty detail entry
      const details = DETAIL_CATEGORIES.has(categoryName) ? [''] : []
      return [...prev, { name: categoryName, details }]
    })
  }

  function isCategorySelected(name: string) {
    return selectedCategories.some(c => c.name === name)
  }

  // Detail management for acting/song categories
  function updateDetail(categoryName: string, index: number, value: string) {
    setSelectedCategories(prev =>
      prev.map(c => {
        if (c.name !== categoryName) return c
        const newDetails = [...c.details]
        newDetails[index] = value
        return { ...c, details: newDetails }
      })
    )
  }

  function addDetail(categoryName: string) {
    setSelectedCategories(prev =>
      prev.map(c => {
        if (c.name !== categoryName) return c
        return { ...c, details: [...c.details, ''] }
      })
    )
  }

  function removeDetail(categoryName: string, index: number) {
    setSelectedCategories(prev =>
      prev.map(c => {
        if (c.name !== categoryName) return c
        const newDetails = c.details.filter((_, i) => i !== index)
        return { ...c, details: newDetails.length === 0 ? [''] : newDetails }
      })
    )
  }

  // Submit
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setSuccess(false)
    setLoading(true)

    try {
      const res = await fetch('/api/admin/add-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filmTitle,
          year,
          grade: grade || null,
          reviewText: reviewText || null,
          pullQuote: pullQuote || null,
          sources,
          considerations: selectedCategories.map(c => ({
            name: c.name,
            details: c.details.filter(d => d.trim() !== ''),
          })),
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Submission failed')
        setLoading(false)
        return
      }

      router.push(`/admin/share/${data.filmId}`)
    } catch (err: any) {
      setError(err.message || 'Network error')
      setLoading(false)
    }
  }


  return (
    <div className="container max-w-3xl mx-auto px-4 py-12">
      <AdminHeader icon={Film} title="Add Review" sub="Grade a film & mark categories for consideration" active="add-review" />

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Film Title with Autocomplete */}
        <div className="relative">
          <label className="block text-sm font-medium text-muted-foreground mb-2">
            <Film className="w-4 h-4 inline mr-1.5 opacity-60" />
            Film Title
          </label>
          <div className="relative">
            <input
              ref={filmInputRef}
              type="text"
              value={filmTitle}
              onChange={(e) => handleFilmInputChange(e.target.value)}
              onFocus={() => { if (filmResults.length > 0) setShowFilmDropdown(true) }}
              required
              className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-4 py-3 text-lg"
              placeholder="Start typing a film title..."
            />
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
          </div>

          {showFilmDropdown && filmResults.length > 0 && (
            <div
              ref={dropdownRef}
              className="absolute z-50 w-full mt-1 stock border border-border rounded-[10px] shadow-xl overflow-hidden max-h-60 overflow-y-auto"
            >
              {filmResults.map((f) => (
                <button
                  key={f.film_id}
                  type="button"
                  onClick={() => selectFilm(f)}
                  className="w-full px-4 py-2.5 text-left hover:bg-secondary transition-colors flex items-center justify-between"
                >
                  <span className="text-foreground">{f.title}</span>
                  {f.release_year && (
                    <span className="text-sm text-muted-foreground">{f.release_year}</span>
                  )}
                </button>
              ))}
            </div>
          )}
          {searchingFilms && (
            <div className="absolute right-12 top-[42px] -translate-y-1/2">
              <div className="w-3 h-3 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          )}
        </div>

        {/* Year */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">
            <Calendar className="w-4 h-4 inline mr-1.5 opacity-60" />
            Year
          </label>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value) || new Date().getFullYear())}
            min={1900}
            max={2099}
            className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-32 px-4 py-2 font-display text-2xl font-black"
          />
        </div>

        {/* Grade Selector */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-3">
            <Star className="w-4 h-4 inline mr-1.5 opacity-60" />
            Letter Grade
          </label>
          <div className="space-y-2">
            {GRADE_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex flex-wrap gap-2.5 justify-start">
                {row.map((g) => {
                  const isSelected = grade === g
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-label={g}
                      aria-pressed={isSelected}
                      title={g}
                      onClick={() => setGrade(grade === g ? '' : g)}
                      className={`transition-all ${isSelected ? 'hex-ring scale-110' : grade ? 'opacity-45 hover:opacity-100' : 'hover:scale-105'}`}
                    >
                      <HexGrade grade={g} className="h-[55px] w-12" />
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Categories for Consideration */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-1">
            <Trophy className="w-4 h-4 inline mr-1.5 opacity-60" />
            Categories for Consideration
          </label>
          <p className="text-xs text-muted-foreground/70 mb-4">
            Select categories this film should be considered for. Considerations are not official nominations — those are determined at the end of each film year.
          </p>

          <div className="space-y-6">
            {CATEGORY_GROUPS.map((group) => {
              const GroupIcon = ICON_MAP[group.icon] || Trophy
              return (
                <div key={group.label}>
                  {/* Group Header */}
                  <div className="flex items-center gap-2.5 mb-3">
                    <HexIcon icon={GroupIcon} tone="page" size="sm" />
                    <span className="font-display text-2xl font-black uppercase leading-none">{group.label}</span>
                    <span aria-hidden className="flex-1 border-t border-border" />
                  </div>

                  {/* Category Checkboxes */}
                  <div className="space-y-2">
                    {group.categories.map((cat) => {
                      const catIconName = CATEGORY_ICONS[cat] || 'trophy'
                      const CatIcon = ICON_MAP[catIconName] || Trophy
                      const selected = isCategorySelected(cat)
                      const hasDetailInput = DETAIL_CATEGORIES.has(cat)
                      const catData = selectedCategories.find(c => c.name === cat)

                      return (
                        <div key={cat} className="space-y-0">
                          {/* Category row */}
                          <div
                            className={`stock flex items-center gap-3 px-3 py-2.5 rounded-[10px] transition-all cursor-pointer ${
                              selected
                                ? 'ring-2 ring-sky-400/70 bg-linear-to-r from-sky-300/35 to-sky-300/35'
                                : 'hover:bg-linear-to-r from-white/30 to-white/30'
                            } ${selected && hasDetailInput && catData && catData.details.length > 0 ? 'rounded-b-none' : ''}`}
                            onClick={() => toggleCategory(cat)}
                          >
                            <HexIcon icon={CatIcon} tone={selected ? 'sky' : 'ink'} size="sm" />
                            <span className={`font-display text-lg uppercase leading-none flex-1 ${selected ? 'font-black' : 'font-extrabold text-ink-muted'}`}>
                              {cat}
                            </span>
                            {selected && (
                              <Check aria-label="Under consideration" className="w-4 h-4 text-sky-800" strokeWidth={2.5} />
                            )}
                          </div>

                          {/* Detail inputs for acting/song categories */}
                          {selected && hasDetailInput && catData && (
                            <div className="stock ring-2 ring-sky-400/70 rounded-b-[10px] border-t-2 border-dashed border-sky-700/40 px-4 py-3 space-y-2">
                              <p className="text-[10px] uppercase tracking-ticket text-muted-foreground">
                                {getDetailLabel(cat)}
                              </p>
                              {catData.details.map((detail, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={detail}
                                    onChange={(e) => updateDetail(cat, idx, e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    placeholder={getDetailPlaceholder(cat)}
                                    className="flex-1 min-w-0 px-3 py-1.5 bg-white/50 border border-border rounded-md text-sm placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary"
                                  />
                                  {catData.details.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); removeDetail(cat, idx) }}
                                      className="p-1 text-ink-muted hover:text-red-700 transition-colors"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); addDetail(cat) }}
                                className="flex items-center gap-1.5 text-xs text-accent hover:underline mt-1"
                              >
                                <Plus className="w-3 h-3" />
                                Add another {cat === 'Original Song' ? 'song' : 'performance'}
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Review Text */}
        <div>
          <label className="block text-sm font-medium text-muted-foreground mb-2">
            <PenTool className="w-4 h-4 inline mr-1.5 opacity-60" />
            Written Review <span className="opacity-50">(optional)</span>
          </label>
          <textarea
            ref={reviewRef}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            onPaste={(e) => pasteAsReviewMarkup(e, reviewText, setReviewText)}
            rows={5}
            className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-4 py-3 resize-y"
            placeholder="Write your review here..."
          />
          {reviewText.trim() && (
            <div className="mt-4">
              <QuoteField review={reviewText} value={pullQuote} onChange={setPullQuote} reviewRef={reviewRef}
                className="stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary w-full px-4 py-3 resize-y" />
              <div className="mt-4"><SourcesEditor value={sources} onChange={setSources} review={reviewText} /></div>
            </div>
          )}
        </div>

        {/* Error / Success */}
        {error && (
          <div className="stock p-4 rounded-[10px] ring-2 ring-red-600/70 text-sm font-medium">
            {error}
          </div>
        )}
        {success && (
          <div className="stock p-4 rounded-[10px] ring-2 ring-primary text-sm font-medium flex items-center gap-2">
            <Check className="w-4 h-4" />
            Review & considerations submitted successfully!
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !filmTitle}
          className="w-full py-3.5 btn-gold text-[1.4rem]! disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-ink/30 border-t-ink rounded-full animate-spin" />
          ) : (
            <>
              <Trophy className="w-5 h-5" />
              Submit Review
            </>
          )}
        </button>
      </form>
    </div>
  )
}
