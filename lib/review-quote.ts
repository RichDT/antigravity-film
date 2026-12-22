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
export function reviewQuote(review: string | null, chosen: string | null): string | null {
  if (!review?.trim()) return null
  if (chosen?.trim() && quoteFits(review, chosen)) return chosen.replace(/\s+/g, ' ').trim()
  const text = review.replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim()
  return text.length > OPENING_MAX ? text.slice(0, OPENING_MAX).replace(/\s\S*$/, '') + '…' : text
}

/** What's wrong with a quote being saved, or null when it's fine (an empty one clears the choice). */
export function quoteProblem(review: string, quote: string): string | null {
  if (!quote.trim()) return null
  if (quote.trim().length > QUOTE_MAX) return `The homepage quote is ${quote.trim().length} characters; the limit is ${QUOTE_MAX}.`
  if (!quoteFits(review, quote)) return 'The homepage quote doesn’t match the review word for word. Use … where words are left out.'
  return null
}
