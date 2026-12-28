import type { Metadata } from 'next';
import Link from '@/components/site-link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ImportPanel } from '@/components/account/ImportPanel';

export const metadata: Metadata = { title: 'Import your films · Rich Picks', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function ImportPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/signin?next=/account/import');
  const { data: profile } = await supabase.from('profiles').select('handle').eq('user_id', user.id).maybeSingle();
  return (
    <div className="max-w-2xl mx-auto px-4 pt-12 pb-16">
      <Link href="/account" className="text-xs text-muted-foreground hover:text-foreground">← Your account</Link>
      <h1 className="mt-3 font-display text-6xl md:text-7xl font-black uppercase leading-[0.85]">Import your films</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Bring your ratings, reviews, and watchlist from another site. Your file is read in your browser; only the films,
        grades, and reviews are sent to Rich Picks.
      </p>
      {profile?.handle
        ? <ImportPanel handle={profile.handle} />
        : <p className="mt-6 text-sm">First <Link href="/account" className="text-accent hover:underline">choose a public handle</Link>. Imported reviews appear next to it.</p>}
    </div>
  );
}
