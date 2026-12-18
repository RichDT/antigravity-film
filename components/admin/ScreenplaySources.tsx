'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';

export interface ScreenplayFilm {
  filmId: number; title: string; year: number | null; wikipediaUrl: string | null; awards: string;
  source: 'original' | 'adapted' | null;
  basis: 'manual' | 'rich' | 'awards' | 'wikipedia' | null;
}

const navLink = 'px-3 py-1.5 rounded-lg bg-secondary/50 text-muted-foreground hover:text-foreground hover:bg-secondary transition-all';
const BASIS_LABEL: Record<string, string> = {
  manual: 'your call', rich: 'your Rich Picks category', awards: 'split-category awards', wikipedia: 'Wikipedia “Based on”',
};

/** Admin: set Original or Adapted for films whose undivided screenplay nominations can't be placed automatically. */
export function ScreenplaySources({ films: initial }: { films: ScreenplayFilm[] }) {
  const [films, setFilms] = useState(initial);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');

  const open = useMemo(() => films.filter(f => !f.source), [films]);
  const settled = useMemo(() => films.filter(f => f.source), [films]);

  async function save(film: ScreenplayFilm, source: 'original' | 'adapted' | null) {
    setSaving(film.filmId); setError('');
    const res = await fetch('/api/admin/screenplay-source', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filmId: film.filmId, source }),
    });
    setSaving(null);
    if (!res.ok) { setError((await res.json().catch(() => ({}))).error ?? 'Couldn’t save.'); return; }
    // Clearing your call: the page reload shows what the automatic sources say now
    if (source === null) { window.location.reload(); return; }
    setFilms(fs => fs.map(f => f.filmId === film.filmId ? { ...f, source, basis: 'manual' } : f));
  }

  const row = (f: ScreenplayFilm) => (
    <li key={f.filmId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 border-b border-border/60">
      <div className="flex-1 min-w-[14rem]">
        <Link href={`/film/${f.filmId}`} className="font-serif text-foreground hover:underline">{f.title}</Link>
        <span className="text-muted-foreground text-sm"> ({f.year ?? '—'})</span>
        {f.wikipediaUrl && (
          <a href={f.wikipediaUrl} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center text-muted-foreground hover:text-foreground" title="Wikipedia">
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <div className="text-xs text-muted-foreground">
          {f.awards}{f.basis && <> · from {BASIS_LABEL[f.basis]}</>}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {(['original', 'adapted'] as const).map(s => (
          <button key={s} disabled={saving === f.filmId} onClick={() => save(f, s)}
            className={`h-8 px-3 rounded-md text-sm border transition-colors disabled:opacity-50 ${f.source === s
              ? 'bg-primary/15 border-primary/50 text-primary font-medium'
              : 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary'}`}>
            {s === 'original' ? 'Original' : 'Adapted'}
          </button>
        ))}
        {f.basis === 'manual' && (
          <button disabled={saving === f.filmId} onClick={() => save(f, null)} className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50">
            Clear
          </button>
        )}
      </div>
    </li>
  );

  return (
    <div className="container max-w-4xl mx-auto px-6 pt-24 pb-20">
      <div className="flex gap-2 mb-8 text-sm flex-wrap">
        <Link href="/admin/add-review" className={navLink}>Add Review</Link>
        <Link href="/admin/nominations" className={navLink}>Nominations</Link>
        <Link href="/admin/winners" className={navLink}>Winners</Link>
        <Link href="/admin/share" className={navLink}>Share</Link>
        <Link href="/admin/feedback" className={navLink}>Feedback</Link>
        <Link href="/admin/moderation" className={navLink}>Moderation</Link>
        <span className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-medium">Screenplays</span>
      </div>

      <h1 className="font-serif text-3xl mb-2">Original or adapted?</h1>
      <p className="text-sm text-muted-foreground mb-8 max-w-2xl">
        These films were nominated for a screenplay award that doesn’t split Original from Adapted (the Globes, and
        BAFTA, NBR and the Spirit Awards before their splits). Until a film is set, its page lists that nomination in a
        plain “Screenplay” row. Your choice beats every automatic source.
      </p>
      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

      <h2 className="font-serif text-xl mb-2">Needs your call <span className="text-muted-foreground text-base">({open.length})</span></h2>
      {open.length ? <ul className="mb-10">{open.map(row)}</ul> : <p className="text-sm text-muted-foreground mb-10">All set.</p>}

      <details>
        <summary className="font-serif text-xl cursor-pointer mb-2">Settled <span className="text-muted-foreground text-base">({settled.length})</span></summary>
        <ul>{settled.map(row)}</ul>
      </details>
    </div>
  );
}
