'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Flag, Eye, EyeOff, Trash2, X, Plus } from 'lucide-react';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { createClient } from '@/lib/supabase/client';

interface QueueItem {
  comment_id: number; film_id: number; film_title: string; handle: string; body: string;
  created_at: string; hidden: boolean; reports: number; reasons: string[] | null;
}

/** Admin: reported and recent takes, hide/unhide/delete, and the blocked-terms list. */
export function ModerationQueue() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [filter, setFilter] = useState<'reported' | 'hidden' | 'all'>('reported');
  const [terms, setTerms] = useState<string[]>([]);
  const [newTerm, setNewTerm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [{ data: q, error: qErr }, { data: t }] = await Promise.all([
      supabase.rpc('moderation_queue'),
      supabase.from('blocked_terms').select('term').order('term'),
    ]);
    if (qErr) setError(qErr.message);
    setItems((q as QueueItem[]) ?? []);
    setTerms((t ?? []).map(r => r.term));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setHidden(id: number, hidden: boolean) {
    const { error: err } = await createClient().from('film_comments')
      .update({ hidden, hidden_reason: hidden ? 'Hidden by admin' : null }).eq('comment_id', id);
    if (err) setError(err.message); else load();
  }

  async function remove(id: number) {
    if (!window.confirm('Delete this take permanently?')) return;
    const { error: err } = await createClient().from('film_comments').delete().eq('comment_id', id);
    if (err) setError(err.message); else load();
  }

  async function addTerm(e: React.FormEvent) {
    e.preventDefault();
    const term = newTerm.trim().toLowerCase();
    if (!term) return;
    const { error: err } = await createClient().from('blocked_terms').insert({ term });
    if (err && err.code !== '23505') { setError(err.message); return; }
    setNewTerm('');
    load();
  }

  async function removeTerm(term: string) {
    const { error: err } = await createClient().from('blocked_terms').delete().eq('term', term);
    if (err) setError(err.message); else load();
  }

  const shown = items.filter(i => filter === 'all' ? true : filter === 'hidden' ? i.hidden : i.reports > 0 && !i.hidden);
  const counts = { reported: items.filter(i => i.reports > 0 && !i.hidden).length, hidden: items.filter(i => i.hidden).length, all: items.length };

  return (
    <div className="container max-w-3xl mx-auto px-4 py-12">
      <AdminHeader icon={Flag} title="Moderation" active="moderation" />

      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

      <div className="flex gap-2 mb-4 text-xs">
        {(['reported', 'hidden', 'all'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`h-9 px-3 rounded-[6px] border-2 border-dashed capitalize ${filter === f ? 'bg-stock text-ink border-transparent font-semibold' : 'border-border text-muted-foreground hover:text-foreground'}`}>
            {f} · {counts[f]}
          </button>
        ))}
      </div>

      <ul className="space-y-3 mb-12">
        {loading && <li className="text-sm text-muted-foreground">Loading…</li>}
        {!loading && shown.length === 0 && <li className="text-sm text-muted-foreground italic">Nothing here.</li>}
        {shown.map(i => (
          <li key={i.comment_id} className={`stock rounded-[10px] px-4 py-3 text-sm ${i.hidden ? 'opacity-60' : i.reports ? 'ring-2 ring-orange-500/70' : ''}`}>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-medium">@{i.handle}</span>
              <span className="text-muted-foreground">on</span>
              <Link href={`/film/${i.film_id}`} className="text-accent hover:underline">{i.film_title}</Link>
              <span className="text-[11px] text-muted-foreground">{new Date(i.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
              {i.reports > 0 && <span className="inline-flex items-center gap-1 text-[11px] text-orange-800 font-medium"><Flag className="w-3 h-3" />{i.reports} report{i.reports > 1 ? 's' : ''}</span>}
              {i.hidden && <span className="text-[11px] text-muted-foreground">Hidden</span>}
            </div>
            <p className="mt-1 text-foreground/85 whitespace-pre-line break-words">{i.body}</p>
            {i.reasons && i.reasons.filter(Boolean).length > 0 && (
              <ul className="mt-1 text-[11px] text-muted-foreground list-disc pl-4">
                {i.reasons.filter(Boolean).map((r, n) => <li key={n}>{r}</li>)}
              </ul>
            )}
            <div className="mt-2 flex gap-2">
              <button onClick={() => setHidden(i.comment_id, !i.hidden)} className="h-9 px-3 rounded-md border border-border text-xs inline-flex items-center gap-1.5 hover:border-foreground/40">
                {i.hidden ? <><Eye className="w-3.5 h-3.5" />Unhide</> : <><EyeOff className="w-3.5 h-3.5" />Hide</>}
              </button>
              <button onClick={() => remove(i.comment_id)} className="h-9 px-3 rounded-md border border-border text-xs inline-flex items-center gap-1.5 text-red-800 hover:border-red-800/60">
                <Trash2 className="w-3.5 h-3.5" />Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      <h2 className="font-display text-2xl font-black uppercase leading-none mb-2">Blocked terms</h2>
      <p className="text-xs text-muted-foreground mb-3">Takes containing any of these as a whole word are rejected when posted. Keep this to unambiguous slurs; words with innocent uses cause false positives.</p>
      <form onSubmit={addTerm} className="flex gap-2 mb-3">
        <input value={newTerm} onChange={e => setNewTerm(e.target.value)} placeholder="Add a term…" aria-label="New blocked term"
          className="flex-1 min-w-0 h-10 px-3 text-base sm:text-sm stock border border-border rounded-[10px] placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 focus:ring-primary" />
        <button className="h-10 px-3 rounded-md bg-primary text-ink text-xs font-semibold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" />Add</button>
      </form>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">{terms.length} terms (click to show)</summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {terms.map(t => (
            <span key={t} className="inline-flex items-center gap-1 h-8 pl-2.5 pr-1 rounded-full border border-border text-xs">
              {t}
              <button onClick={() => removeTerm(t)} aria-label={`Remove ${t}`} className="p-1 text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      </details>
    </div>
  );
}
