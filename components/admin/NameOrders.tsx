'use client';

import { useState } from 'react';
import { ExternalLink, Users } from 'lucide-react';
import Link from '@/components/site-link';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { familyFirstSplit, givenFirstSplit } from '@/lib/person-name';

export interface UnsureName { id: number; name: string; films: string | null; wikipediaUrl: string | null }

/** Admin: say which word is the surname for new people whose name could be read either way round. */
export function NameOrders({ people }: { people: UnsureName[] }) {
  const [chosen, setChosen] = useState<Record<number, boolean>>({});
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function save(id: number, familyFirst: boolean) {
    setSaving(id); setError('');
    const res = await fetch('/api/admin/name-order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ personId: id, familyFirst }),
    }).catch(() => null);
    setSaving(null);
    if (!res?.ok) { setError((await res?.json().catch(() => null))?.error ?? 'Couldn’t save.'); return; }
    setChosen(c => ({ ...c, [id]: familyFirst }));
  }

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <AdminHeader icon={Users} title="Which is the surname?" active="names" />
      <p className="text-sm text-muted-foreground mb-8 max-w-2xl">
        These new names could be read either way round: Gong Li’s surname is Gong, but Hong Chau’s is Chau. Your choice
        decides where the person sorts. The name itself is always shown as written.
      </p>
      {error && <p className="text-sm text-destructive mb-4">{error}</p>}
      {people.length ? (
        <ul className="stock rounded-[14px] overflow-hidden">
          {people.map(p => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 border-b-2 border-dotted border-perforation last:border-b-0">
              <div className="flex-1 min-w-[14rem]">
                <Link href={`/person/${p.id}`} className="font-display text-xl font-black uppercase leading-none hover:underline">{p.name}</Link>
                {p.wikipediaUrl && (
                  <a href={p.wikipediaUrl} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center text-muted-foreground hover:text-foreground" title="Wikipedia">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {p.films && <div className="text-xs text-muted-foreground">{p.films}</div>}
              </div>
              <div role="group" aria-label={`Surname of ${p.name}`} className="flex items-center gap-1.5">
                {[familyFirstSplit(p.name), givenFirstSplit(p.name)].map(s => (
                  <button key={String(s.familyFirst)} disabled={saving === p.id} aria-pressed={chosen[p.id] === s.familyFirst} onClick={() => save(p.id, s.familyFirst)}
                    className={`h-8 px-3 rounded-md text-sm border transition-colors disabled:opacity-50 ${chosen[p.id] === s.familyFirst
                      ? 'bg-ink border-ink text-stock font-medium'
                      : 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary'}`}>
                    {s.last}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">All set. New names that need your call will appear here.</p>}
    </div>
  );
}
