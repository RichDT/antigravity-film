import { NextRequest, NextResponse } from 'next/server'
import { refreshSiteData } from '@/lib/refresh-site'
import { query } from '@/lib/db'
import { getAdminUser } from '@/lib/auth'
import { formatReview } from '@/lib/review-format'
import { quoteProblem } from '@/lib/review-quote'
import { cleanSources } from '@/lib/review-sources'

// A whole grade, or a split grade between two (e.g. B//B-)
const G = '(?:A\\+|A|A-|B\\+|B|B-|C\\+|C|C-|D\\+|D|D-|F)'
const GRADE_RE = new RegExp(`^${G}(?://${G})?$`)

// Rich's grade (and optionally review text) saved from the site's community widgets — the
// admin's grade is always Rich's official grade, never a community rating.
export async function POST(request: NextRequest) {
  const user = await getAdminUser()
  if (!user) return NextResponse.json({ error: 'Admin only' }, { status: 403 })

  const { filmId, grade, reviewText, pullQuote, sources, replaceReview } = await request.json()
  const id = parseInt(filmId)
  if (isNaN(id)) return NextResponse.json({ error: 'filmId is required' }, { status: 400 })
  if (grade != null && !GRADE_RE.test(grade)) return NextResponse.json({ error: 'Invalid grade' }, { status: 400 })
  if (grade == null && !reviewText?.trim() && !replaceReview) return NextResponse.json({ error: 'Nothing to save' }, { status: 400 })

  const film = await query(`SELECT release_year, title FROM films WHERE film_id = $1`, [id])
  if (!film.rows.length) return NextResponse.json({ error: 'Film not found' }, { status: 404 })

  // Full-text edit from the film page: replace the review text outright (empty clears it)
  if (replaceReview) {
    const text = typeof reviewText === 'string' ? reviewText.replace(/\r\n/g, '\n').trim() : ''
    // Names, titles and cited years are corrected to the database's official versions
    const corrected = text ? (await formatReview(text, { filmTitle: film.rows[0].title })).correctedRaw : ''
    // The homepage quote gets the same corrections, so it still matches; left out of the request, it isn't touched
    const setsQuote = typeof pullQuote === 'string'
    const quote = setsQuote && pullQuote.trim() ? (await formatReview(pullQuote.trim(), { filmTitle: film.rows[0].title })).correctedRaw : ''
    const problem = quoteProblem(corrected, quote)
    if (problem) return NextResponse.json({ error: problem }, { status: 400 })
    // The reference list, like the quote, is replaced only when the request carries one
    const setsSources = Array.isArray(sources)
    const refs = cleanSources(sources)
    await query(
      `INSERT INTO reviews (film_id, review_text, pull_quote, sources) VALUES ($1, $2, $3, $5)
       ON CONFLICT (film_id) DO UPDATE SET review_text = EXCLUDED.review_text,
         pull_quote = CASE WHEN $4 THEN EXCLUDED.pull_quote ELSE reviews.pull_quote END,
         sources = CASE WHEN $6 THEN EXCLUDED.sources ELSE reviews.sources END, updated_at = CURRENT_TIMESTAMP`,
      [id, corrected || null, quote || null, setsQuote, refs.length ? JSON.stringify(refs) : null, setsSources]
    )
    await refreshSiteData({ films: [id] })
    return NextResponse.json({ ok: true })
  }

  await query(
    `INSERT INTO reviews (film_id, grade, review_text)
     VALUES ($1, $2, $3)
     ON CONFLICT (film_id) DO UPDATE SET
       grade = COALESCE(EXCLUDED.grade, reviews.grade),
       review_text = COALESCE(EXCLUDED.review_text, reviews.review_text),
       updated_at = CURRENT_TIMESTAMP`,
    [id, grade ?? null, reviewText?.trim() ? (await formatReview(reviewText.trim(), { filmTitle: film.rows[0].title })).correctedRaw : null]
  )

  await refreshSiteData({ films: [id], ranks: true })
  return NextResponse.json({ ok: true })
}
