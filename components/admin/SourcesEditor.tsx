'use client';

import { Plus, X } from 'lucide-react';
import { type ReviewSource, sourceProblem, sourceSurname, sourceYear } from '@/lib/review-sources';

const EMPTY: ReviewSource = { author: '', date: '', title: '', outlet: '', url: '' };

/** The review's reference list, edited alongside its text. Each entry is cited in the review as
 *  (Surname, Year); the editor flags entries the text never cites. */
export function SourcesEditor({ value, onChange, review }: { value: ReviewSource[]; onChange: (v: ReviewSource[]) => void; review: string }) {
  const set = (i: number, k: keyof ReviewSource, v: string) => onChange(value.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const input = 'w-full bg-background/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/40';
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-ticket text-muted-foreground">References</p>
        <button type="button" onClick={() => onChange([...value, { ...EMPTY }])}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">
          <Plus className="w-3.5 h-3.5" /> Add source
        </button>
      </div>
      {value.length === 0 && (
        <p className="text-xs text-muted-foreground leading-relaxed">
          Cite a source in the text as <span className="font-mono">(Surname, 2026)</span>, then add it here; the citation links to it.
        </p>
      )}
      {value.map((s, i) => {
        const problem = sourceProblem(s);
        const surname = sourceSurname(s), year = sourceYear(s);
        const cited = !surname || !year || new RegExp(`${surname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[ \\t]+et al\\.|[ \\t]+(?:and|&)[ \\t]+[^,;()]+)?,[ \\t]*${year}`, 'u').test(review);
        return (
          <div key={i} className="rounded-md border border-border p-3 space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_9rem_auto]">
              <input className={input} placeholder="Author, e.g. Bamigboye, B." value={s.author} onChange={e => set(i, 'author', e.target.value)} />
              <input className={input} placeholder="2026-12-03" value={s.date} onChange={e => set(i, 'date', e.target.value)} />
              <button type="button" aria-label="Remove source" onClick={() => onChange(value.filter((_, j) => j !== i))}
                className="justify-self-end rounded-md p-1.5 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <input className={input} placeholder="Headline" value={s.title} onChange={e => set(i, 'title', e.target.value)} />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[12rem_1fr]">
              <input className={input} placeholder="Outlet, e.g. Deadline" value={s.outlet} onChange={e => set(i, 'outlet', e.target.value)} />
              <input className={input} placeholder="https://…" value={s.url} onChange={e => set(i, 'url', e.target.value)} />
            </div>
            {(problem || !cited) && (
              <p className="text-xs text-amber-400">{problem ?? `The review doesn’t cite (${surname}, ${year}) yet.`}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
