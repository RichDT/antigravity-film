'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Loader2, Upload, RotateCcw, CheckCircle2 } from 'lucide-react';
import { GRADE_SCALE } from '@/lib/community';
import { readExport, type ImportItem, type ImportSource, type ParseResult } from '@/lib/import/parse';
import { DEFAULT_STAR_GRADES, STAR_STEPS, starLabel } from '@/lib/import/grades';
import { getGradeColor } from '@/components/grade-hex';

const SOURCES: { id: ImportSource; name: string; accept: string; how: React.ReactNode }[] = [
  {
    id: 'letterboxd', name: 'Letterboxd', accept: '.zip,.csv',
    how: <>On Letterboxd, open <b>Settings → Import &amp; Export</b> and choose <b>Export your data</b>. Upload the .zip it gives you (or the CSV files inside it). Ratings, reviews, watched films, and your watchlist all come across.</>,
  },
  {
    id: 'imdb', name: 'IMDb', accept: '.csv',
    how: <>On IMDb, open <b>Your Ratings</b> and use <b>Export</b>; do the same on your <b>Watchlist</b> if you like. Upload the CSV files. IMDb doesn’t include written reviews, and TV series are left out.</>,
  },
  {
    id: 'csv', name: 'Another site (CSV)', accept: '.csv',
    how: <>Any CSV with a <b>Title</b> column. Also understood: <b>Year</b>, <b>Directors</b>, <b>Rating</b> (½–5 stars) or <b>Rating10</b> (1–10), <b>Review</b>, and <b>Watchlist</b> (yes = want to see). It’s the same layout Letterboxd’s importer uses, so tools that convert other sites for Letterboxd work here too.</>,
  },
];

const BATCH = 200;
const n = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString()} ${count === 1 ? one : many}`;

interface Totals {
  matched: number; created: { id: number; title: string; year: number | null }[]; notCreated: { title: string; reason: string }[];
  seen: number; want: number; graded: number; gradesKept: number; takes: number; takesSkipped: { title: string; reason: string }[];
}
const empty = (): Totals => ({ matched: 0, created: [], notCreated: [], seen: 0, want: 0, graded: 0, gradesKept: 0, takes: 0, takesSkipped: [] });

export function ImportPanel({ handle }: { handle: string }) {
  const [source, setSource] = useState<ImportSource>('letterboxd');
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [mapping, setMapping] = useState<Record<string, string>>(DEFAULT_STAR_GRADES);
  const [replaceGrades, setReplaceGrades] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [totals, setTotals] = useState<Totals | null>(null);
  const src = SOURCES.find(s => s.id === source)!;

  const counts = useMemo(() => {
    const items = parsed?.items ?? [];
    const byStars: Record<string, number> = {};
    for (const it of items) if (it.stars) byStars[String(it.stars)] = (byStars[String(it.stars)] ?? 0) + 1;
    return {
      films: items.length, rated: items.filter(i => i.stars).length, reviews: items.filter(i => i.review).length,
      seen: items.filter(i => i.seen).length, want: items.filter(i => i.want).length, byStars,
    };
  }, [parsed]);

  async function choose(files: FileList | null) {
    if (!files?.length) return;
    setReading(true); setError(''); setParsed(null); setTotals(null);
    try {
      const res = await readExport(source, [...files]);
      if (!res.items.length) {
        const left = res.skipped.map(s => `${s.count.toLocaleString()} ${s.reason}`).join(' and ');
        throw new Error(left ? `No films to import: the file only has ${left}, which Rich Picks leaves out.` : 'No films found in that file.');
      }
      setParsed(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t read that file.');
    }
    setReading(false);
  }

  async function run() {
    if (!parsed) return;
    const send = parsed.items.map((it: ImportItem) => ({
      title: it.title, originalTitle: it.originalTitle, year: it.year, directors: it.directors,
      grade: it.stars ? mapping[String(it.stars)] ?? null : null, review: it.review, seen: it.seen, want: it.want,
    }));
    const t = empty();
    setError(''); setProgress({ done: 0, total: send.length });
    for (let i = 0; i < send.length; i += BATCH) {
      const res = await fetch('/api/import', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, items: send.slice(i, i + BATCH), replaceGrades }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { setError(`${body.error ?? 'The import stopped.'} ${i ? `The first ${i} films were imported; run it again to finish (nothing is duplicated).` : ''}`); break; }
      t.matched += body.matched; t.created.push(...body.created); t.notCreated.push(...body.notCreated);
      t.seen += body.seen; t.want += body.want; t.graded += body.graded; t.gradesKept += body.gradesKept;
      t.takes += body.takes; t.takesSkipped.push(...body.takesSkipped);
      setProgress({ done: Math.min(send.length, i + BATCH), total: send.length });
    }
    setTotals(t); setProgress(null);
  }

  const busy = reading || !!progress;

  if (totals) {
    return (
      <section className="mt-6 rounded-lg border border-border bg-card p-4 space-y-4">
        <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="w-5 h-5 text-emerald-400" /> Import finished</p>
        <ul className="text-sm space-y-1">
          <li>{n(totals.matched, 'film')} matched films already on Rich Picks{totals.created.length ? `; ${n(totals.created.length, 'film was', 'films were')} new to the site and added` : ''}.</li>
          <li>{n(totals.graded, 'grade')} saved{totals.gradesKept ? ` · ${totals.gradesKept.toLocaleString()} kept your existing Rich Picks grade` : ''}.</li>
          <li>{n(totals.seen, 'film')} marked seen · {totals.want.toLocaleString()} added to Want to see.</li>
          <li>{n(totals.takes, 'review')} posted as takes under @{handle}.</li>
        </ul>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {totals.takesSkipped.length > 0 && <Details title={`${totals.takesSkipped.length} reviews not posted`} rows={totals.takesSkipped.map(s => `${s.title}: ${s.reason}`)} />}
        {totals.notCreated.length > 0 && <Details title={`${totals.notCreated.length} films not added`} rows={totals.notCreated.map(s => `${s.title}: ${s.reason}`)} />}
        {totals.created.length > 0 && <Details title={`${totals.created.length} films added to Rich Picks`} rows={totals.created.map(c => `${c.title}${c.year ? ` (${c.year})` : ''}`)} />}
        <p className="text-xs text-muted-foreground">You can change any grade or edit or delete any take from your account page or the film’s page.</p>
        <div className="flex gap-3">
          <Link href="/account" className="h-10 px-4 inline-flex items-center rounded-md bg-accent text-accent-foreground text-sm font-semibold">See your films</Link>
          <button onClick={() => { setTotals(null); setParsed(null); }} className="h-10 px-4 rounded-md border border-border text-sm">Import another file</button>
        </div>
      </section>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-lg border border-border bg-card p-4 space-y-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">1 · Where from?</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Import from">
          {SOURCES.map(s => (
            <button key={s.id} role="radio" aria-checked={source === s.id} disabled={busy}
              onClick={() => { setSource(s.id); setParsed(null); setError(''); }}
              className={`h-10 px-4 rounded-full border text-sm ${source === s.id ? 'bg-accent text-accent-foreground border-accent' : 'border-border text-muted-foreground hover:text-foreground'}`}>
              {s.name}
            </button>
          ))}
        </div>
        <p className="text-sm text-foreground/80 leading-relaxed">{src.how}</p>
        <label className={`flex items-center justify-center gap-2 h-12 rounded-md border border-dashed border-border text-sm cursor-pointer hover:border-accent/60 ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
          {reading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {reading ? 'Reading…' : parsed ? `Read ${parsed.files.join(', ')} · choose again` : `Choose your ${src.name === 'Another site (CSV)' ? 'CSV' : src.name} file`}
          <input type="file" accept={src.accept} multiple className="sr-only" onChange={e => { void choose(e.target.files); e.target.value = ''; }} />
        </label>
        {error && !progress && <p className="text-sm text-destructive">{error}</p>}
      </section>

      {parsed && (
        <>
          <section className="rounded-lg border border-border bg-card p-4 space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">2 · What we found</p>
            <p className="text-sm">
              {n(counts.films, 'film')} · {counts.rated.toLocaleString()} rated · {n(counts.reviews, 'review')} ·{' '}
              {counts.seen.toLocaleString()} seen · {counts.want.toLocaleString()} on your watchlist
            </p>
            {parsed.skipped.map(s => <p key={s.reason} className="text-xs text-muted-foreground">Left out: {s.count.toLocaleString()} {s.reason}.</p>)}
          </section>

          {counts.rated > 0 && (
            <section className="rounded-lg border border-border bg-card p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">3 · Stars to grades</p>
                <button onClick={() => setMapping(DEFAULT_STAR_GRADES)} disabled={busy} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
              <p className="text-sm text-foreground/80">
                Rich grades on letters, A+ to F-. Star sites tend to run generous, so by default five stars is an A rather than an A+.
                Change any row to suit how you rate.{source !== 'letterboxd' ? ' Ten-point ratings count as half as many stars (a 9 is 4½ stars).' : ''}
              </p>
              <ul className="divide-y divide-border/60">
                {STAR_STEPS.map(s => {
                  const k = String(s); const g = mapping[k];
                  return (
                    <li key={k} className="flex items-center gap-3 py-2">
                      <span className="w-24 text-primary tracking-wider" aria-label={`${s} stars`}>{starLabel(s)}</span>
                      <span className="w-20 text-xs text-muted-foreground">{counts.byStars[k] ? n(counts.byStars[k], 'film') : '—'}</span>
                      <span className={`ml-auto w-14 text-center rounded text-xs font-bold py-1 ${getGradeColor(g)}`}>{g}</span>
                      <select value={g} disabled={busy} onChange={e => setMapping(m => ({ ...m, [k]: e.target.value }))}
                        aria-label={`Grade for ${s} stars`} className="h-9 rounded-md border border-border bg-background px-2 text-sm">
                        {GRADE_SCALE.map(x => <option key={x} value={x}>{x}</option>)}
                      </select>
                    </li>
                  );
                })}
              </ul>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={replaceGrades} disabled={busy} onChange={e => setReplaceGrades(e.target.checked)} className="mt-1" />
                <span>Replace grades I’ve already given on Rich Picks <span className="text-muted-foreground">(otherwise those are kept)</span></span>
              </label>
            </section>
          )}

          <section className="rounded-lg border border-border bg-card p-4 space-y-3">
            {counts.reviews > 0 && (
              <p className="text-sm text-foreground/80">
                Your {counts.reviews === 1 ? 'review' : `${counts.reviews.toLocaleString()} reviews`} will be posted publicly as takes under <b>@{handle}</b>, at full length.
                Films where you already have a take keep that take. You can edit or delete any of them afterwards.
              </p>
            )}
            <p className="text-xs text-muted-foreground">Films Rich Picks doesn’t have yet are added to the site. Running the same import twice doesn’t duplicate anything.</p>
            {progress && (
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-secondary overflow-hidden"><div className="h-full bg-accent transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} /></div>
                <p className="text-xs text-muted-foreground">{progress.done.toLocaleString()} of {progress.total.toLocaleString()} films…</p>
              </div>
            )}
            {error && progress === null && totals === null && parsed && <p className="text-sm text-destructive">{error}</p>}
            <button onClick={run} disabled={busy}
              className="h-11 px-5 rounded-md bg-accent text-accent-foreground text-sm font-semibold disabled:opacity-40 inline-flex items-center gap-2">
              {progress && <Loader2 className="w-4 h-4 animate-spin" />} Import {n(counts.films, 'film')}
            </button>
          </section>
        </>
      )}
    </div>
  );
}

function Details({ title, rows }: { title: string; rows: string[] }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{title}</summary>
      <ul className="mt-2 max-h-64 overflow-y-auto space-y-0.5 text-xs text-foreground/80">{rows.map((r, i) => <li key={i}>{r}</li>)}</ul>
    </details>
  );
}
