// Decides whether a Wikipedia article really is the film we're looking for. Title searches on Wikipedia
// happily return a different, similarly named film ("Easy A" → "Easy Money"), so every automatic lookup
// runs its candidate through this before trusting it. When in doubt it says no: storing nothing is better
// than storing another film's crew, money and runtime.
import { query } from './db'

const NUMBER_WORDS: Record<string, string> = {
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17',
  eighteen: '18', nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50', hundred: '100',
}

const ROMAN: Record<string, string> = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9' }

/** Lowercase, no accents, "&" → "and", number words and Roman numerals → digits, apostrophes dropped, other punctuation → space. */
export function normFilmTitle(s: string): string {
  return s
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
    .replace(/(\w)\$/g, '$1s')
    .replace(/&/g, ' and ')
    .replace(/['’‘`]/g, '')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ').map(w => NUMBER_WORDS[w] ?? ROMAN[w] ?? w).join(' ')
}

/** Page name without the disambiguating "(2010 film)" suffix, and with underscores as spaces. */
export function pageBaseTitle(page: string): string {
  return page.replace(/_/g, ' ').replace(/\s*\([^()]*\)\s*$/, '').trim()
}

/**
 * The forms of a title that may legitimately name its article: as-is; without a ": Subtitle", ", or …" or
 * "(…)" tail; and without a possessive credit ("John Grisham's The Rainmaker" → "The Rainmaker"). Shortened
 * forms are only kept when they still have two or more words, so "Schindler's List" never becomes "List".
 */
function titleForms(t: string): string[] {
  const out = new Set([normFilmTitle(t)])
  const add = (s: string) => { const n = normFilmTitle(s); if (n.split(' ').length >= 2) out.add(n) }
  for (const s of [t, t.replace(/\s*\([^()]*\)\s*$/, '')]) {
    add(s)
    add(s.split(/:\s|,\s*or\b| – | — | - /i)[0])
    const poss = s.match(/^[\p{L}.\- ]+?['’]s\s+(.+)$/u)
    if (poss) add(poss[1])
  }
  return [...out].filter(Boolean)
}

export function titleMatches(page: string, titles: string[]): boolean {
  const name = page.replace(/_/g, ' ')
  const pageForms = new Set([...titleForms(pageBaseTitle(name)), normFilmTitle(name)])
  const wanted = new Set(titles.filter(Boolean).flatMap(titleForms))
  // Also compare with spaces removed, so "Blow-Up" = "Blowup" and "Girl Friends" = "Girlfriends"
  const compact = (s: string) => s.replace(/ /g, '')
  const wantedCompact = new Set([...wanted].map(compact))
  return [...pageForms].some(p => wanted.has(p) || wantedCompact.has(compact(p)))
}

/** Names the article's lead puts in bold ('''…''') plus the infobox name — the titles it says the film goes by. */
export function leadAliases(wt: string): string[] {
  const lead = wt.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>|<ref\b[^>]*\/>|<!--[\s\S]*?-->/gi, '').split(/\n==/)[0]
  const out = [...lead.matchAll(/'''+([^\n]+?)'''+/g)].map(m => m[1].replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').trim())
  const name = lead.match(/\|\s*name\s*=\s*([^\n|]+)/)?.[1]?.trim()
  if (name) out.push(name)
  return out.filter(s => s && s.length < 120)
}

const YEAR = /\b(18[89]\d|19\d\d|20\d\d|2100)\b/g

function infoboxValue(wt: string, field: string): string {
  const m = new RegExp(`\\|\\s*${field}\\s*=([\\s\\S]*?)(?=\\n\\s*\\|\\s*[a-z_ ]+\\s*=|\\n\\}\\})`, 'i').exec(wt)
  return m ? m[1].replace(/<ref\b[^>]*>[\s\S]*?<\/ref>|<ref\b[^>]*\/>|<!--[\s\S]*?-->/gi, '') : ''
}

/** Release years the article gives: infobox release dates, "YYYY films" categories, or the lead sentence. */
export function articleYears(wt: string): number[] {
  const years = new Set<number>()
  const rel = ['released', 'release_date', 'release date', 'first_aired', 'airdate'].map(f => infoboxValue(wt, f)).join(' ')
  for (const m of rel.matchAll(YEAR)) years.add(Number(m[1]))
  for (const m of wt.matchAll(/\[\[Category:\s*(\d{4})\s[^\]]*?films?\b/gi)) years.add(Number(m[1]))
  if (years.size === 0) {
    const lead = wt.replace(/\{\{[\s\S]*?\}\}/g, '').match(/'''[\s\S]{0,300}?\bis an?\s+(\d{4})\b/)
    if (lead) years.add(Number(lead[1]))
  }
  return [...years].sort((a, b) => a - b)
}

const NOT_A_FILM = /\b(series|season|episode|serial|miniseries|programme|program|show|soundtrack|album|song|single|video game|game|novel|book|story|character|magazine|play|musical|franchise|genre|term|festival|studio|company|award|director|actor|actress|producer|editor|cinematographer|composer|screenwriter|writer|critic|filmmaker|animator|singer|musician|band|politician|footballer|player)\b/i

/**
 * A film article: a film infobox, or (for TV films and short films, which often lack one) a short description
 * that calls it a film and nothing else. Disambiguation and set-index pages never count.
 */
export function isFilmArticle(wt: string): boolean {
  if (/\{\{\s*(disambiguation|dab|disambig|hndis|set index|set index article|film index|SIA)\s*(\||\}\})/i.test(wt)) return false
  if (/\bmay (also )?refer to:/i.test(wt.slice(0, 2000))) return false
  if (/\{\{\s*Infobox film\b/i.test(wt)) return true
  const desc = wt.match(/\{\{\s*short description\s*\|([^}]*)\}\}/i)?.[1] ?? ''
  if (desc && !/^none$/i.test(desc.trim())) return /\b(film|movie|documentary|short)\b/i.test(desc) && !NOT_A_FILM.test(desc)
  // No description: the lead's first "is a … film" clause decides
  const lead = wt.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>|<ref\b[^>]*\/>|<!--[\s\S]*?-->/gi, '').replace(/\{\{[^{}]*\}\}/g, '')
  const clause = lead.match(/'''[\s\S]{0,300}?\b(?:is|was) an?\s+([^.\n]{0,150})/)?.[1] ?? ''
  return /\b(film|movie|documentary)\b/i.test(clause) && !NOT_A_FILM.test(clause.split(/\b(?:film|movie|documentary)\b/i)[0] + ' ' + (clause.match(/\b(?:film|movie|documentary)\s+(\w+)/i)?.[1] ?? ''))
}

export type MatchVerdict = { ok: true } | { ok: false; reason: string }

/**
 * Is `page` (its resolved name after redirects) with wikitext `wt` the article for a film known by
 * `titles` and released in one of `years` (±1)? The release year is the U.S. release year, which can
 * trail the premiere, so any release year the article lists counts.
 */
export function matchFilmPage(page: string, wt: string, titles: string[], years: (number | null | undefined)[]): MatchVerdict {
  if (!isFilmArticle(wt)) return { ok: false, reason: 'not a film article' }
  if (!titleMatches(page, titles)) return { ok: false, reason: `title "${pageBaseTitle(page)}" ≠ ${titles.map(t => `"${t}"`).join(' / ')}` }
  const want = years.filter((y): y is number => typeof y === 'number' && y > 0)
  if (want.length === 0) return { ok: false, reason: 'film has no year to check against' }
  const got = articleYears(wt)
  if (got.length === 0) return { ok: false, reason: 'article gives no release year' }
  if (!got.some(g => want.some(w => Math.abs(g - w) <= 1))) return { ok: false, reason: `article year ${got.join('/')} vs ${want.join('/')}` }
  return { ok: true }
}

export interface WikiIO {
  /** Page by name, following redirects; `title` is the page reached. Null when missing or not a film article. */
  fetchPage: (name: string) => Promise<{ title: string; wt: string } | null>
  /** Page names a full-text search returns for the query. */
  search: (q: string) => Promise<string[]>
}

/**
 * Finds the article for a film by title and year, accepting only a page that passes matchFilmPage. Tries the
 * usual "(YEAR film)" / "(film)" names for each of the film's titles, then a search whose hits must also pass.
 * Returns null when nothing qualifies; a guess is worse than no link.
 */
export async function findMatchingFilmPage(io: WikiIO, title: string, year: number, altTitles: string[] = []): Promise<{ page: string; wt: string } | null> {
  const titles = [...new Set([title, ...altTitles].map(t => t?.trim()).filter(Boolean))]
  const tried = new Set<string>()
  const attempt = async (candidate: string) => {
    if (tried.has(candidate)) return null
    tried.add(candidate)
    const hit = await io.fetchPage(candidate)
    if (!hit) return null
    return matchFilmPage(hit.title, hit.wt, titles, [year]).ok ? { page: hit.title, wt: hit.wt } : null
  }
  for (const t of titles) {
    for (const c of [`${t} (${year} film)`, `${t} (${year + 1} film)`, `${t} (${year - 1} film)`, `${t} (film)`, `${t} (${year} documentary film)`, t]) {
      const hit = await attempt(c)
      if (hit) return hit
    }
  }
  try {
    for (const h of await io.search(`${title} ${year} film`)) {
      if (!titleMatches(h, titles)) continue
      const hit = await attempt(h)
      if (hit) return hit
    }
  } catch {}
  return null
}

/** Every title a film goes by in our data: main title, original-language title, and film_titles rows. */
export async function filmTitleVariants(filmId: number): Promise<string[]> {
  const { rows } = await query(
    `SELECT title FROM films WHERE film_id = $1
     UNION SELECT original_title FROM films WHERE film_id = $1 AND original_title IS NOT NULL
     UNION SELECT title FROM film_titles WHERE film_id = $1`, [filmId])
  return rows.map(r => r.title).filter(Boolean)
}
