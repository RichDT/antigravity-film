'use client'

import { type RefObject } from 'react'
import { QUOTE_MAX, quoteProblem } from '@/lib/review-quote'

/** The quote shown on the film's homepage ticket: typed, or lifted from what's selected in the review box. */
export function QuoteField({ review, value, onChange, reviewRef, className }: {
  review: string; value: string; onChange: (v: string) => void; reviewRef: RefObject<HTMLTextAreaElement | null>; className?: string
}) {
  const problem = quoteProblem(review, value)
  function takeSelection() {
    const ta = reviewRef.current
    if (!ta) return
    const picked = review.slice(ta.selectionStart, ta.selectionEnd).replace(/\s+/g, ' ').trim()
    if (picked) onChange(picked)
    else ta.focus()
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="pull-quote" className="text-sm text-muted-foreground">Homepage quote <span className="opacity-60">(optional)</span></label>
        {/* mousedown is held back so pressing the button doesn't drop the selection */}
        <button type="button" onMouseDown={e => e.preventDefault()} onClick={takeSelection}
          className="touch-target rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
          Use selected text
        </button>
      </div>
      <textarea id="pull-quote" value={value} onChange={e => onChange(e.target.value)} rows={3} className={className}
        placeholder="Left empty, the homepage shows the review’s opening words." />
      <p className={`text-xs leading-relaxed ${problem ? 'text-red-400' : 'text-muted-foreground'}`}>
        {problem ?? `${value.trim().length}/${QUOTE_MAX}. Select a passage in the review above, or type one; use … where words are left out.`}
      </p>
    </div>
  )
}
