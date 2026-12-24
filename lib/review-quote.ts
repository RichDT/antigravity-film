// The short quote from a review shown on its ticket (the homepage hero). Rich can choose it
// (reviews.pull_quote); until he does, it falls back to the review's opening words.

/** The longest a chosen quote may be. */
export const QUOTE_MAX = 280
const OPENING_MAX = 220

// Compared without italics markers, and with straight and curly punctuation alike
const norm = (s: string) => s.replace(/\*/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()

/** Whether a quote is word for word from the review. An ellipsis marks words left out, so each
 *  part between ellipses must appear in the review, in order. */
export function quoteFits(review: string, quote: string): boolean {
  const text = norm(review)
  const parts = norm(quote).split(/…|\.\.\./).map(p => p.trim()).filter(Boolean)
  if (!parts.length) return false
  let from = 0
  for (const p of parts) {
    const at = text.indexOf(p, from)
    if (at < 0) return false
    from = at + p.length
  }
  return true
}

/** The quote to show: the chosen one while it still matches the review, otherwise the opening. */
export function reviewQuote(review: string | null, chosen: string | null, openingMax = OPENING_MAX): string | null {
  if (!review?.trim()) return null
  if (chosen?.trim() && quoteFits(review, chosen)) return chosen.replace(/\s+/g, ' ').trim()
  const text = review.replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim()
  return text.length > openingMax ? text.slice(0, openingMax).replace(/\s\S*$/, '') + '…' : text
}

/** The quote as a ticket prints it, inside double quotation marks: any marks within it become single ones. */
export function ticketQuote(review: string | null, chosen: string | null, openingMax?: number): string | null {
  return reviewQuote(review, chosen, openingMax)?.replace(/\*/g, '').replace(/“/g, '‘').replace(/”/g, '’').replace(/"([^"]*)"/g, '‘$1’') ?? null
}

/** A quote cut to at most `max` characters: at the end of a sentence if that keeps most of it, otherwise after a whole word. */
export function trimQuote(quote: string, max: number): string {
  if (quote.length <= max) return quote
  const cut = quote.slice(0, max).replace(/\s+\S*$/, '')
  const ends = [...cut.matchAll(/[a-z0-9’)]{3}[.!?][’)]*(?=\s|$)/g)]
  const last = ends.at(-1)
  const end = last ? last.index + last[0].length : 0
  return end >= max * 0.7 ? cut.slice(0, end) : cut.replace(/[\s,;:.…–—-]+$/, '') + '…'
}

/** What's wrong with a quote being saved, or null when it's fine (an empty one clears the choice). */
export function quoteProblem(review: string, quote: string): string | null {
  if (!quote.trim()) return null
  if (quote.trim().length > QUOTE_MAX) return `The homepage quote is ${quote.trim().length} characters; the limit is ${QUOTE_MAX}.`
  if (!quoteFits(review, quote)) return 'The homepage quote doesn’t match the review word for word. Use … where words are left out.'
  return null
}
