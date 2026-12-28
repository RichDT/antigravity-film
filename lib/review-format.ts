// Turns Rich's plain-text reviews into styled segments for the film page:
//   • *asterisks* mark italics explicitly (pasting from Substack converts its italics to this)
//   • film/TV titles are found from Rich's citation format and italicized:
//       Director's (2002) The Hours          → title after a possessive + (year)
//       Veneno (2020) / Drag Race España (Charles [creator], 2021-present) → title before (…year…)
//     and linked when the film is in the database (matched by title and year ±1)
//   • the reviewed film's own title is italicized wherever it appears
//   • people's names are linked when they match a person in the database
//   • common foreign-language borrowings (début, magnum opus…) are italicized
import { queryCached as query } from '@/lib/db'
import { OTHER_NAMES } from '@/lib/person-lookup'
import { type ReviewSource, orderedSources, findSource } from '@/lib/review-sources'

export type ReviewSegment = { text: string; italic?: boolean; href?: string }

type Range = { start: number; end: number; italic: boolean; href?: string; priority: number; replace?: string }

export type ReviewFormatResult = {
  segments: ReviewSegment[]
  /** The raw text with spellings and cited years corrected to the database's official versions */
  correctedRaw: string
  corrections: { from: string; to: string }[]
}

const LOANWORDS = [
  'début', 'débuts', 'magnum opus', 'magna opera', 'oeuvre', 'œuvre', 'auteur', 'auteurs', 'auteurist',
  'mise-en-scène', 'mise en scène', 'raison d’être', "raison d'être", 'tour de force', 'tours de force',
  'cause célèbre', 'coup de grâce', 'déjà vu', 'enfant terrible', 'enfants terribles', 'fait accompli',
  'femme fatale', 'femmes fatales', 'film noir', 'films noirs', 'joie de vivre', 'je ne sais quoi',
  'belle époque', 'avant-garde', 'cinéma vérité', 'cinéma-vérité', 'vérité', 'nouvelle vague',
  'pièce de résistance', 'savoir-faire', 'sui generis', 'ad nauseam', 'bona fide', 'de rigueur',
  'deus ex machina', 'in medias res', 'non sequitur', 'non sequiturs', 'persona non grata', 'per se',
  'vis-à-vis', 'zeitgeist', 'schadenfreude', 'gesamtkunstwerk', 'doppelgänger', 'doppelgängers',
  'wunderkind', 'leitmotif', 'leitmotifs', 'mélange', 'ingénue', 'ingénues', 'soupçon', 'tableau vivant',
  'tableaux vivants', 'trompe l’oeil', "trompe l'oeil", 'trompe-l’oeil', "trompe-l'oeil", 'et al.', 'et aliorum',
  'a priori', 'a posteriori', 'carte blanche', 'en masse', 'faux pas', 'nom de plume', 'tête-à-tête',
  'cri de coeur', 'cri de cœur', 'roman à clef', 'roman à clé', 'bildungsroman', 'bildungsromans',
  'telenovela', 'telenovelas', 'film à clef', 'grand guignol', 'grand-guignol', 'giallo', 'gialli',
  'kammerspiel', 'cinéaste', 'cinéastes', 'cinéphile', 'cinéphiles', 'mise-en-abyme', 'mise en abyme',
  'l’art pour l’art', 'idée fixe', 'bête noire', 'esprit de corps', 'fin de siècle', 'fin-de-siècle',
  'haute couture', 'nouveau riche', 'objet d’art', 'par excellence', 'succès de scandale',
  'succès d’estime', 'sotto voce', 'chiaroscuro', 'pastiche', 'hommage', 'mutatis mutandis',
  'ex nihilo', 'in toto', 'quid pro quo', 'status quo ante', 'vox populi', 'ars poetica', 'memento mori',
  'tabula rasa', 'terra incognita', 'ad infinitum', 'mea culpa', 'opus', 'corpus',
]
// Words that are already ordinary English and should never be auto-italicized, even if listed above
const NOT_ITALIC = new Set(['opus', 'corpus', 'pastiche'])

const MINOR = new Set(['a', 'an', 'the', 'of', 'and', 'in', 'on', 'to', 'for', 'at', 'by', 'or', 'with', 'from',
  'de', 'la', 'le', 'les', 'el', 'los', 'las', 'del', 'des', 'du', 'di', 'da', 'y', 'e', 'et', 'und', 'der', 'die', 'das'])
const POSSESSIVE_PRONOUNS = new Set(['his', 'her', 'their', 'its', 'our', 'my', 'your'])
// How many lowercase words may sit between a possessive and its (year): "Oe’s truly excellent (2021) Drive My Car"
const MAX_CITATION_MODIFIERS = 4
const NAME_PARTICLES = new Set(['de', 'da', 'das', 'do', 'dos', 'del', 'della', 'di', 'du', 'van', 'von', 'der', 'den', 'le', 'la', 'y', 'bin', 'al', 'ter'])

const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}'’\-·]*/gu // · as in WALL·E
type Tok = { s: number; e: number; w: string }

// Accent-insensitive match key (JS side mirrors FOLD_SQL)
const ACC_FROM = 'áàâäãåāąéèêëēęěíìîïīóòôöõøōőúùûüūůűñńňçćčýÿłśšşżźžřďť'
const ACC_TO   = 'aaaaaaaaeeeeeeeiiiiioooooooouuuuuuunnncccyylssszzzrdt'
const fold = (s: string) => [...s.toLowerCase()].map(ch => { const k = ACC_FROM.indexOf(ch); return k >= 0 ? ACC_TO[k] : ch }).join('')
const FOLD_SQL = (col: string) => `translate(lower(${col}), '${ACC_FROM}', '${ACC_TO}')`

const isCap = (w: string) => /^\p{Lu}/u.test(w) || /^\d/.test(w)
const stripPossessive = (w: string) => w.replace(/['’]s$/u, '').replace(/(s)['’]$/u, '$1')
const hasPossessive = (w: string) => /['’]s$/u.test(w) || /s['’]$/u.test(w)

function tokenize(text: string): Tok[] {
  const out: Tok[] = []
  for (const m of text.matchAll(WORD)) out.push({ s: m.index!, e: m.index! + m[0].length, w: m[0] })
  return out
}

/** Strip *asterisk* markup, returning plain text and the explicit italic ranges. */
function parseMarkup(raw: string): { text: string; em: { start: number; end: number }[]; map: number[] } {
  let text = ''
  const em: { start: number; end: number }[] = []
  const map: number[] = [] // plain-text index → raw index
  let i = 0
  while (i < raw.length) {
    if (raw[i] === '*') {
      const close = raw.indexOf('*', i + 1)
      const inner = close > i + 1 ? raw.slice(i + 1, close) : ''
      if (close > i + 1 && !inner.includes('\n')) {
        em.push({ start: text.length, end: text.length + inner.length })
        for (let k = 0; k < inner.length; k++) map.push(i + 1 + k)
        text += inner
        i = close + 1
        continue
      }
    }
    map.push(i)
    text += raw[i++]
  }
  map.push(raw.length)
  return { text, em, map }
}

/** `sources` is the review's reference list: an APA citation that matches one links to its entry (#ref-N). */
export async function formatReview(raw: string, opts: { filmTitle: string; sources?: ReviewSource[] }): Promise<ReviewFormatResult> {
  const { text, em, map } = parseMarkup(raw)
  const toks = tokenize(text)
  const ranges: Range[] = []
  const lower = (s: string) => s.toLowerCase()

  // Token index lookup helpers
  const tokIndexAtOrAfter = (pos: number) => toks.findIndex(t => t.s >= pos)
  const tokIndexBefore = (pos: number) => { let k = -1; for (let j = 0; j < toks.length && toks[j].e <= pos; j++) k = j; return k }
  const sepOk = (a: Tok, b: Tok) => /^[\s:,&!?–—-]*$/u.test(text.slice(a.e, b.s)) && !/[()\n]/.test(text.slice(a.e, b.s))
  const plainSep = (a: Tok, b: Tok) => /^[ \t]+$/.test(text.slice(a.e, b.s)) || /^[ \t]*:[ \t]+$/.test(text.slice(a.e, b.s))

  // ── 1. Year-anchored title candidates ──────────────────────────────────────
  type Anchor = { year: number; yearStart: number; close: number; backOnly: boolean; dir: 'fwd' | 'back'; startTok: number; candidates: { s: number; e: number }[]; fallback: { s: number; e: number } | null; maybeSource?: boolean }
  const anchors: Anchor[] = []
  // Year markers: (2002) / (Creator [creator], 2021-present), [2015] inside parentheses,
  // and "Title, 2023)" closing a parenthetical
  const YEAR = '(1[89]\\d\\d|20\\d\\d)'
  const marks: { open: number; close: number; year: number; yearStart: number; backOnly: boolean }[] = []
  for (const m of text.matchAll(new RegExp(`\\(([^()\\n]*?\\b${YEAR}\\b[^()\\n]*)\\)`, 'g')))
    marks.push({ open: m.index!, close: m.index! + m[0].length, year: parseInt(m[2], 10), yearStart: m.index! + 1 + m[1].search(new RegExp(`\\b${m[2]}\\b`)), backOnly: false })
  // [2015] after a possessive, or Title [Director & Writer, 2026]: the bracketed form of a
  // citation that sits inside parentheses
  for (const m of text.matchAll(new RegExp(`\\[((?:[^\\[\\]()\\n]*?,[ \\t]*)?)${YEAR}(?:[–-](?:\\d{4}|present))?\\]`, 'g')))
    marks.push({ open: m.index!, close: m.index! + m[0].length, year: parseInt(m[2], 10), yearStart: m.index! + 1 + m[1].length, backOnly: false })
  for (const m of text.matchAll(new RegExp(`,[ \\t]*${YEAR}(?:[–-](?:\\d{4}|present))?[ \\t]*\\)`, 'g')))
    marks.push({ open: m.index!, close: m.index! + m[0].length, year: parseInt(m[1], 10), yearStart: m.index! + m[0].indexOf(m[1]), backOnly: true })
  // Director's (Year) Title, also with a possessive pronoun or a few lowercase words before the year:
  // "his (2021) Drive My Car", "his and Oe’s truly excellent (2021) Drive My Car"
  const isOwner = (w: string) => hasPossessive(w) || POSSESSIVE_PRONOUNS.has(lower(w))
  // Three or more creators: Rich writes the full Latin genitive, "Gillespie et aliorum (2021)
  // Cruella". APA's abbreviation also counts: "Gillespie et al.’s (2021) Cruella" or "Gillespie
  // et al. (2021) Cruella"; the tokenizer splits that into "et", "al" and a lone "s".
  const isEtAl = (j: number) => {
    const before = text.slice(0, toks[j].s)
    if (lower(toks[j].w) === 'aliorum') return /\bet[ \t]+$/u.test(before)
    if (toks[j].w === 's') return /\bet al\.['’]$/u.test(before)
    return toks[j].w === 'al' && /\bet[ \t]+$/u.test(before) && text[toks[j].e] === '.'
  }
  const citesForward = (prev: number) => {
    for (let j = prev, words = 0; j >= 0; j--) {
      if (isOwner(toks[j].w) || isEtAl(j)) return true
      // only lowercase modifiers ("truly excellent", "strange, lovely") may sit between owner and year
      if (isCap(toks[j].w) || ++words > MAX_CITATION_MODIFIERS) return false
      if (j === 0 || !/^[ \t]*,?[ \t]+$/.test(text.slice(toks[j - 1].e, toks[j].s))) return false
    }
    return false
  }
  // APA source citations cite an article, not a film: "(Bamigboye, 2026)", "(Smith et al., 2025)",
  // "(Smith and Jones, 2025)", "(according to recent interviews; Bamigboye, 2026; Turkeltaub, 2026)".
  // A year after "; " is always a source. One right after "(" may instead be a film's credits,
  // "Some Like It Hot (Wilder and Diamond, 1959)", so that anchor is only flagged and decided
  // once the database says whether the text before it is a film or a person.
  const SURNAME = "\\p{Lu}[\\p{L}\\p{M}'’\\-]+"
  const sourceYears = new Map<number, 'list' | 'lead'>()
  for (const m of text.matchAll(new RegExp(`(\\(|;[ \\t]*)${SURNAME}(?:[ \\t]+et al\\.|[ \\t]+(?:and|&)[ \\t]+${SURNAME})?,[ \\t]*${YEAR}[a-z]?(?=[ \\t]*[;)])`, 'gu')))
    sourceYears.set(m.index! + m[0].lastIndexOf(m[2]), m[1] === '(' ? 'lead' : 'list')
  for (const { open, close, year, yearStart, backOnly } of marks) {
    const source = sourceYears.get(yearStart)
    if (source === 'list') continue
    const maybeSource = source === 'lead'
    const prev = tokIndexBefore(open)
    const prevTok = prev >= 0 ? toks[prev] : null
    // A title may end in an ellipsis that belongs to it: Say Anything... (1989)
    const ellipsis = prevTok ? (text.slice(prevTok.e, open).match(/^(?:\.\.\.|…)(?=[ \t]*$)/)?.[0] ?? '') : ''
    // "et al. (2021)": the abbreviation's full stop sits between "al" and the year
    const etAlDot = prevTok && !ellipsis && prevTok.w === 'al' && isEtAl(prev) ? 1 : 0
    const touchesPrev = prevTok && /^[ \t]*$/.test(text.slice(prevTok.e + ellipsis.length + etAlDot, open))
    if (prevTok && touchesPrev && !backOnly && !ellipsis && citesForward(prev)) {
      // Director's (Year) Title — title follows
      const first = tokIndexAtOrAfter(close)
      if (first < 0 || !/^[ \t]*$/.test(text.slice(close, toks[first].s))) continue
      const candidates: { s: number; e: number }[] = []
      for (let j = first; j < Math.min(toks.length, first + 10); j++) {
        if (j > first && !sepOk(toks[j - 1], toks[j])) break
        candidates.push({ s: toks[first].s, e: toks[j].e })
      }
      // Fallback: capitalized run (minor words allowed between capitals)
      let end = -1
      if (isCap(toks[first].w)) {
        end = first
        for (let j = first + 1; j < toks.length && plainSep(toks[j - 1], toks[j]); j++) {
          if (isCap(toks[j].w)) end = j
          else if (!MINOR.has(lower(toks[j].w))) break
        }
      }
      anchors.push({ year, yearStart, close, backOnly, dir: 'fwd', startTok: first, candidates, fallback: end >= 0 ? { s: toks[first].s, e: toks[end].e } : null, maybeSource })
    } else if (prevTok && touchesPrev) {
      // Title (Year) / Title (Creator [creator], Years) — title precedes
      const last = prev
      const candidates: { s: number; e: number }[] = []
      for (let j = last; j >= Math.max(0, last - 9); j--) {
        if (j < last && !sepOk(toks[j], toks[j + 1])) break
        candidates.push({ s: toks[j].s, e: toks[last].e })
        if (ellipsis) candidates.push({ s: toks[j].s, e: toks[last].e + ellipsis.length })
      }
      let start = -1
      if (isCap(toks[last].w)) {
        start = last
        for (let j = last - 1; j >= 0 && plainSep(toks[j], toks[j + 1]); j--) {
          if (isCap(toks[j].w)) start = j
          else if (!MINOR.has(lower(toks[j].w))) break
        }
        // A run can't open on a lowercase minor word
        while (start < last && !isCap(toks[start].w)) start++
      }
      anchors.push({ year, yearStart, close, backOnly, dir: 'back', startTok: last, candidates, fallback: start >= 0 ? { s: toks[start].s, e: toks[last].e + ellipsis.length } : null, maybeSource })
    }
  }

  // Names in reviews that match the wrong record in the people table: places, categories, and namesakes
  // (the novelist Thomas Mann, the actor Chris Evans, the tennis coach Richard Williams)
  const NOT_THIS_PERSON = new Set(['new york', 'art direction', 'breakthrough performance', 'best screenplay', 'thomas mann', 'chris evans', 'richard williams'])
  // Series and books that share a title with one film in the database; cited with a year, they match by it
  const NOT_THIS_FILM = new Set(['the bear', 'sex and the city', 'pride and prejudice'])

  // ── 2. Person-name candidates (2–5 word capitalized runs) ─────────────────
  const nameCands: { s: number; e: number; key: string }[] = []
  for (let i = 0; i < toks.length; i++) {
    if (!/^\p{Lu}/u.test(toks[i].w)) continue
    for (let j = i + 1; j < Math.min(toks.length, i + 5); j++) {
      if (!plainSep(toks[j - 1], toks[j]) || /:/.test(text.slice(toks[j - 1].e, toks[j].s))) break
      if (hasPossessive(toks[j - 1].w)) break
      const w = toks[j].w
      if (!/^\p{Lu}/u.test(w) && !NAME_PARTICLES.has(lower(w))) break
      if (!/^\p{Lu}/u.test(w)) continue
      const e = toks[j].e - (hasPossessive(w) ? (w.length - stripPossessive(w).length) : 0)
      nameCands.push({ s: toks[i].s, e, key: fold(text.slice(toks[i].s, e)) })
    }
  }

  // ── 3. Database lookups ───────────────────────────────────────────────────
  const titleKeys = new Set<string>()
  for (const a of anchors) for (const c of a.candidates) titleKeys.add(fold(text.slice(c.s, c.e)))
  for (const r of em) titleKeys.add(fold(text.slice(r.start, r.end)))
  const [filmRes, peopleRes, otherRes] = await Promise.all([
    titleKeys.size
      ? // English title, original-language title, or another release title; `cited` is the
      // spelling that matched, so a cited original title is kept rather than swapped for English
      query(`SELECT film_id, release_year, t AS cited FROM films
               CROSS JOIN LATERAL (SELECT title UNION SELECT original_title UNION SELECT ft.title FROM film_titles ft WHERE ft.film_id = films.film_id) v(t)
               WHERE t IS NOT NULL AND ${FOLD_SQL('t')} = ANY($1)`, [[...titleKeys]])
      : Promise.resolve({ rows: [] as any[] }),
    nameCands.length
      ? query(`SELECT DISTINCT ON (${FOLD_SQL('p.name')}) p.person_id, p.name, ${FOLD_SQL('p.name')} AS lname
               FROM people p LEFT JOIN nomination_people np USING (person_id)
               WHERE ${FOLD_SQL('p.name')} = ANY($1)
               GROUP BY p.person_id, p.name
               ORDER BY ${FOLD_SQL('p.name')}, count(np.nomination_id) DESC, p.person_id`, [[...new Set(nameCands.map(c => c.key))]])
      : Promise.resolve({ rows: [] as any[] }),
    nameCands.length
      ? query(`SELECT person_id, ${FOLD_SQL('lname')} AS key FROM (${OTHER_NAMES}) o WHERE ${FOLD_SQL('lname')} = ANY($1) ORDER BY person_id DESC`, [[...new Set(nameCands.map(c => c.key))]])
      : Promise.resolve({ rows: [] as any[] }),
  ])
  const filmsByTitle = new Map<string, { id: number; year: number; title: string }[]>()
  for (const f of filmRes.rows as any[]) {
    const k = fold(f.cited)
    if (!filmsByTitle.has(k)) filmsByTitle.set(k, [])
    if (!filmsByTitle.get(k)!.some(x => x.id === f.film_id)) filmsByTitle.get(k)!.push({ id: f.film_id, year: f.release_year, title: f.cited })
  }
  const personByName = new Map<string, { id: number; name?: string }>()
  // A nickname, or a name without its nickname, links to the person but stays as Rich wrote it
  for (const p of otherRes.rows as any[]) personByName.set(p.key, { id: p.person_id })
  for (const p of peopleRes.rows as any[]) personByName.set(p.lname, { id: p.person_id, name: p.name })

  const own = opts.filmTitle ? fold(opts.filmTitle) : null
  const findFilm = (title: string, year?: number) => {
    const key = fold(title)
    const list = filmsByTitle.get(key) ?? []
    // A lowercase phrase (lingua franca) is a film only if the film is spelled that way
    if (/^\p{Ll}/u.test(title) && !list.some(f => f.title === title)) return undefined
    // Without a year, a series, a book, or a short form of the reviewed film's title is not a film
    if (year == null && (NOT_THIS_FILM.has(key) || (own && own !== key && (own.startsWith(key + ' ') || own.endsWith(' ' + key))))) return undefined
    if (year == null) return list.length === 1 ? list[0] : undefined
    return list.filter(f => f.year != null && Math.abs(f.year - year) <= 1).sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year))[0]
  }

  // The database's spelling of a title, unless only its capitals differ: those stay as Rich wrote them
  const spelled = (written: string, official: string) => written.toLowerCase() === official.toLowerCase() ? undefined : official

  // ── 4. Build ranges ───────────────────────────────────────────────────────
  // exact title text as written → link and the database's official spelling
  const knownTitles = new Map<string, { href?: string; official?: string }>()
  // Parentheticals with a title just before the "(": in "Title (Wilder and Diamond, 1960)"
  // the names before ", 1960)" are credits, not a second title
  const citedCloses = new Set<number>()
  for (const a of anchors) {
    let best: { s: number; e: number; href: string; official: string; year: number } | null = null
    // (Judkins [dev.], 2021-2022) is a series, not a film
    const span = /^\s*[-–—]\s*(?:\d{4}|present)/i.test(text.slice(a.yearStart + 4, a.yearStart + 16))
    for (const c of a.candidates) {
      if (span) break
      const m = findFilm(text.slice(c.s, c.e), a.year)
      // another film of the reviewed film's name, from the year before or after, is not the reviewed film
      const f = m && own && fold(m.title) === own && m.year !== a.year ? undefined : m
      if (f && (!best || c.e - c.s > best.e - best.s)) best = { ...c, href: `/film/${f.id}`, official: f.title, year: f.year }
    }
    if (a.backOnly && citedCloses.has(a.close)) continue
    // After a quoted work, “Rhapsody in Blue” (Gershwin, 1924), the name is a credit too
    if (a.backOnly && /”\s*$/.test(text.slice(0, text.lastIndexOf('(', a.yearStart)))) continue
    // A capitalized title right before the "(" claims the parenthetical, even when that
    // title isn't in the database
    if (!a.backOnly && a.dir === 'back' && (best || a.fallback)) citedCloses.add(a.close)
    if (best) {
      ranges.push({ start: best.s, end: best.e, italic: true, href: best.href, priority: 3, replace: spelled(text.slice(best.s, best.e), best.official) })
      knownTitles.set(text.slice(best.s, best.e), { href: best.href, official: best.official })
      // The cited year must match the film's year in the database
      if (best.year !== a.year) ranges.push({ start: a.yearStart, end: a.yearStart + 4, italic: false, priority: 5, replace: String(best.year) })
    } else if (a.fallback && !(a.dir === 'back' && !a.backOnly && em.some(r => r.start > a.fallback!.e && r.end <= a.close))
      && !(a.maybeSource && (a.backOnly || personByName.has(fold(text.slice(a.fallback.s, a.fallback.e)))))) {
      // (in "Kidman’s Satine (*Moulin Rouge!*, 2001)" the title is the one inside; an APA source
      // citation after a person's name, or the source's own surname, isn't a title at all)
      ranges.push({ start: a.fallback.s, end: a.fallback.e, italic: true, priority: 3 })
      knownTitles.set(text.slice(a.fallback.s, a.fallback.e), {})
    }
  }
  for (const r of em) {
    const t = text.slice(r.start, r.end)
    // year from an adjacent parenthetical, if any
    const near = text.slice(Math.max(0, r.start - 12), r.start) + text.slice(r.end, r.end + 40)
    const y = near.match(/\((?:[^()]*?)\b(1[89]\d\d|20\d\d)\b/)?.[1]
    const f = findFilm(t, y ? parseInt(y, 10) : undefined)
    ranges.push({ start: r.start, end: r.end, italic: true, href: f ? `/film/${f.id}` : undefined, priority: 4, replace: f && spelled(t, f.title) })
    if (f) knownTitles.set(t, { href: `/film/${f.id}`, official: f.title })
  }
  // Repeat mentions of titles already identified, plus the reviewed film's own title
  if (opts.filmTitle && !knownTitles.has(opts.filmTitle)) knownTitles.set(opts.filmTitle, {})
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const [t, { href, official }] of knownTitles) {
    if (t.length < 3) continue
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escape(t)}(?![\\p{L}\\p{N}])`, 'gu')
    for (const m of text.matchAll(re)) {
      const isOwn = t === opts.filmTitle
      ranges.push({ start: m.index!, end: m.index! + t.length, italic: true, href: isOwn ? undefined : href, priority: 2, replace: official && spelled(t, official) })
    }
  }
  // People
  const sortedNames = nameCands.filter(c => personByName.has(c.key) && !NOT_THIS_PERSON.has(c.key)).sort((a, b) => (b.e - b.s) - (a.e - a.s))
  for (const c of sortedNames) { const p = personByName.get(c.key)!; ranges.push({ start: c.s, end: c.e, italic: false, href: `/person/${p.id}`, priority: 1, replace: p.name }) }
  // Loanwords
  for (const w of LOANWORDS) {
    if (NOT_ITALIC.has(w)) continue
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escape(w)}(?![\\p{L}\\p{N}])`, 'giu')
    for (const m of text.matchAll(re)) ranges.push({ start: m.index!, end: m.index! + m[0].length, italic: true, priority: 0 })
  }

  // ── 4b. APA source citations that match the review's reference list link to their entry ──
  if (opts.sources?.length) {
    const ordered = orderedSources(opts.sources)
    for (const m of text.matchAll(new RegExp(`(\\(|;[ \\t]*)(${SURNAME})((?:[ \\t]+et al\\.|[ \\t]+(?:and|&)[ \\t]+${SURNAME})?,[ \\t]*)${YEAR}([a-z]?)(?=[ \\t]*[;)])`, 'gu'))) {
      const ref = findSource(ordered, m[2], m[4], m[5])
      if (!ref) continue
      const start = m.index! + m[1].length
      ranges.push({ start, end: m.index! + m[0].length, italic: false, href: `#${ref.id}`, priority: 10 })
    }
  }

  // ── 5. Resolve overlaps (higher priority, then longer, wins) and emit ─────
  ranges.sort((a, b) => b.priority - a.priority || (b.end - b.start) - (a.end - a.start) || a.start - b.start)
  const placed: Range[] = []
  for (const r of ranges) {
    if (placed.some(p => r.start < p.end && p.start < r.end)) continue
    placed.push(r)
  }
  placed.sort((a, b) => a.start - b.start)
  const out: ReviewSegment[] = []
  let pos = 0
  for (const r of placed) {
    if (r.start > pos) out.push({ text: text.slice(pos, r.start) })
    out.push({ text: r.replace ?? text.slice(r.start, r.end), italic: r.italic || undefined, href: r.href })
    pos = r.end
  }
  if (pos < text.length) out.push({ text: text.slice(pos) })

  // Apply the same corrections to the raw text (asterisks kept), last first so positions hold
  const corrections: { from: string; to: string }[] = []
  let correctedRaw = raw
  for (const r of [...placed].reverse()) {
    const from = text.slice(r.start, r.end)
    if (r.replace == null || r.replace === from) continue
    const rs = map[r.start], re = map[r.end - 1] + 1
    if (raw.slice(rs, re) !== from) continue // markup inside the span; leave it alone
    correctedRaw = correctedRaw.slice(0, rs) + r.replace + correctedRaw.slice(re)
    corrections.unshift({ from, to: r.replace })
  }
  return { segments: out, correctedRaw, corrections }
}
