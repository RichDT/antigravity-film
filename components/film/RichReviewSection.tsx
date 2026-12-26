'use client';

import React, { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil } from 'lucide-react';
import { useAuthStatus } from '@/lib/use-auth-status';
import { pasteAsReviewMarkup } from '@/lib/paste-markup';
import { useReviewDisclosure } from '@/components/film/ReviewDisclosure';
import { QuoteField } from '@/components/admin/QuoteField';
import { SourcesEditor } from '@/components/admin/SourcesEditor';
import type { ReviewSource } from '@/lib/review-sources';

/** "Rich's Review" on the film page. The formatted review comes in as children (rendered on the
 *  server); the admin gets an inline editor for the raw text. */
export function RichReviewSection({ filmId, rawText, pullQuote, sources = [], children }: { filmId: number; rawText: string; pullQuote: string; sources?: ReviewSource[]; children: React.ReactNode }) {
  const { isAdmin } = useAuthStatus();
  const { open } = useReviewDisclosure();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(rawText);
  const [quote, setQuote] = useState(pullQuote);
  const [refs, setRefs] = useState<ReviewSource[]>(sources);
  const reviewRef = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  if (!rawText && !isAdmin) return null;

  async function save() {
    setSaving(true); setError(null);
    const res = await fetch('/api/admin/grade', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filmId, reviewText: draft, pullQuote: quote, sources: refs, replaceReview: true }),
    });
    setSaving(false);
    if (!res.ok) { setError((await res.json().catch(() => ({}))).error ?? 'Couldn’t save the review.'); return; }
    startRefresh(() => { router.refresh(); setEditing(false); });
  }

  const busy = saving || refreshing;

  return (
    // folded until asked for; the text stays in the page, so search engines and find-in-page still have it
    <section id="review" hidden={!!rawText && !open && !editing} className="scroll-mt-28 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-4 motion-safe:duration-300" aria-labelledby="review-heading">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 mb-8">
        <div className="flex flex-col gap-1">
          <p className="text-xs uppercase tracking-ticket text-muted-foreground">The review</p>
          <h2 id="review-heading" className="font-display text-4xl md:text-5xl font-black uppercase leading-none">Rich&apos;s review</h2>
        </div>
        <span aria-hidden className="mb-2 h-px flex-1 border-t border-dashed border-foreground/35" />
        {isAdmin && !editing && (
          <button onClick={() => { setDraft(rawText); setQuote(pullQuote); setRefs(sources); setEditing(true); }}
            className="touch-target inline-flex items-center gap-1.5 rounded-full border border-foreground/60 px-4 py-2 text-xs uppercase tracking-ticket text-foreground hover:bg-foreground hover:text-background transition-colors">
            <Pencil className="w-3.5 h-3.5" /> {rawText ? 'Edit review' : 'Add review'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="rounded-lg border border-accent/40 bg-card px-5 py-5 md:px-6 space-y-3">
          <textarea
            ref={reviewRef}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onPaste={e => pasteAsReviewMarkup(e, draft, setDraft)}
            rows={16}
            autoFocus
            className="w-full font-review text-[17px] leading-[1.75] bg-background/60 border border-border rounded-md px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40 resize-y"
            placeholder="Write the review…"
          />
          <p className="text-xs text-muted-foreground leading-relaxed">
            Wrap words in <span className="font-mono">*asterisks*</span> to italicize them. Pasting from Substack keeps its italics.
            Titles cited as <span className="font-mono">Director’s (2002) Title</span> or <span className="font-mono">Title (2020)</span>, borrowed words like
            <em> début</em>, and names of people on the site are styled and linked automatically.
          </p>
          <QuoteField review={draft} value={quote} onChange={setQuote} reviewRef={reviewRef}
            className="w-full font-review text-[17px] leading-[1.6] bg-background/60 border border-border rounded-md px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40 resize-y" />
          <SourcesEditor value={refs} onChange={setRefs} review={draft} />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => { setEditing(false); setError(null); }} disabled={busy}
              className="px-3 py-1.5 text-sm rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-50">Cancel</button>
            <button onClick={save} disabled={busy || (draft === rawText && quote === pullQuote && JSON.stringify(refs) === JSON.stringify(sources))}
              className="px-3 py-1.5 btn-gold rounded-md disabled:opacity-50">
              {saving ? 'Saving…' : refreshing ? 'Updating page…' : 'Save review'}
            </button>
          </div>
        </div>
      ) : rawText ? (
        children
      ) : (
        <p className="text-sm text-muted-foreground italic">No written review yet.</p>
      )}
    </section>
  );
}
