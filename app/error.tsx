'use client';

import Link from 'next/link';
import { inServicePause, PAUSE_MESSAGE } from '@/lib/service-pause';

/** Shown when a page can't load its data, e.g. during the database pause. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const paused = inServicePause();
  return (
    <div className="container max-w-xl mx-auto px-6 py-24 text-center">
      <h1 className="font-serif text-3xl font-bold mb-3">This page couldn’t load right now</h1>
      <p className="text-muted-foreground mb-8">
        {paused ? PAUSE_MESSAGE : 'Something went wrong fetching its data. Please try again in a moment.'}
      </p>
      <div className="flex justify-center gap-3 text-sm">
        <button onClick={reset} className="rounded-md border border-border px-4 py-2 hover:bg-secondary/60">Try again</button>
        <Link href="/" className="rounded-md bg-accent text-accent-foreground px-4 py-2 font-semibold">Go to the homepage</Link>
      </div>
    </div>
  );
}
