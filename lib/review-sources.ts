// A review's reference list: the sources behind claims cited in its text with APA author–date
// citations, e.g. "(Bamigboye, 2026; Turkeltaub, 2026)". Stored in reviews.sources (jsonb).

export type ReviewSource = {
  /** APA author list as it should print, e.g. "Bamigboye, B." or "Smith, J., & Lee, K." */
  author: string
  /** YYYY, YYYY-MM or YYYY-MM-DD */
  date: string
  title: string
  outlet: string
  url: string
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DATE_RE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/

/** Keeps only well-formed entries, trimmed; anything else from a request is dropped. */
export function cleanSources(raw: unknown): ReviewSource[] {
  if (!Array.isArray(raw)) return []
  const out: ReviewSource[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const get = (k: string) => (typeof (r as any)[k] === 'string' ? (r as any)[k].trim() : '')
    const s = { author: get('author'), date: get('date'), title: get('title'), outlet: get('outlet'), url: get('url') }
    if (!s.author && !s.title && !s.url) continue
    if (s.url && !/^https?:\/\//i.test(s.url)) s.url = ''
    out.push(s)
  }
  return out
}

/** What's missing or malformed in an entry, for the editor; null when it's complete. */
export function sourceProblem(s: ReviewSource): string | null {
  if (!s.author) return 'Needs an author'
  if (!/^\p{Lu}/u.test(s.author)) return 'Author should start with a surname, e.g. “Bamigboye, B.”'
  if (!DATE_RE.test(s.date)) return 'Date should be YYYY, YYYY-MM or YYYY-MM-DD'
  if (!s.title) return 'Needs a headline'
  if (!s.outlet) return 'Needs an outlet'
  if (!s.url) return 'Needs a link starting with https://'
  return null
}

export const sourceYear = (s: ReviewSource) => s.date.match(DATE_RE)?.[1] ?? ''
/** Surname that leads the in-text citation: everything before the first comma (or the whole name, for a group author). */
export const sourceSurname = (s: ReviewSource) => s.author.split(',')[0].trim()

/** "2026, December 3" for APA's date in parentheses. */
export function apaDate(s: ReviewSource): string {
  const m = s.date.match(DATE_RE)
  if (!m) return 'n.d.'
  const [, y, mo, d] = m
  const month = mo ? MONTHS[parseInt(mo, 10) - 1] : ''
  return month ? `${y}, ${month}${d ? ` ${parseInt(d, 10)}` : ''}` : y
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’]/g, "'")

/** In APA order (by author, then date), each with its anchor id and the year suffix ("a", "b")
 *  that tells apart two by the same author in the same year. */
export function orderedSources(sources: ReviewSource[]) {
  const sorted = [...sources].sort((a, b) => fold(a.author).localeCompare(fold(b.author)) || a.date.localeCompare(b.date))
  const counts = new Map<string, number>()
  for (const s of sorted) { const k = fold(sourceSurname(s)) + sourceYear(s); counts.set(k, (counts.get(k) ?? 0) + 1) }
  const seen = new Map<string, number>()
  return sorted.map((s, i) => {
    const k = fold(sourceSurname(s)) + sourceYear(s)
    const n = seen.get(k) ?? 0
    seen.set(k, n + 1)
    const suffix = (counts.get(k) ?? 0) > 1 ? String.fromCharCode(97 + n) : ''
    return { source: s, id: `ref-${i + 1}`, suffix }
  })
}

/** Finds the reference an in-text citation points to: "Bamigboye" + "2026" (+ optional "a"). */
export function findSource(ordered: ReturnType<typeof orderedSources>, surname: string, year: string, suffix = '') {
  const key = fold(surname)
  const matches = ordered.filter(o => fold(sourceSurname(o.source)) === key && sourceYear(o.source) === year)
  if (!matches.length) return undefined
  return suffix ? matches.find(o => o.suffix === suffix) : matches[0]
}

/** Wayback Machine lookup for the copy saved nearest the article's date. */
export function archiveUrl(s: ReviewSource): string {
  const m = s.date.match(DATE_RE)
  const stamp = m ? `${m[1]}${m[2] ?? '12'}${m[3] ?? '31'}` : '2'
  return `https://web.archive.org/web/${stamp}/${s.url}`
}
