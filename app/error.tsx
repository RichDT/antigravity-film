'use client';

import Link from '@/components/site-link';
import { inServicePause, PAUSE_MESSAGE } from '@/lib/service-pause';
import { BlankStamp, StubContent, Ticket, TicketLabel, TicketRows, pillClass } from '@/components/admit-one/ticket';

/** Shown when a page can't load its data, e.g. during the database pause: a ticket whose stamp was never struck. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const paused = inServicePause();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 md:px-8 md:py-24 xl:px-0">
      <Ticket sideFrom="lg" bodyClassName="justify-between"
        stub={
          <StubContent label="Grade" line={<span className="flex h-20 items-center font-display text-5xl font-black uppercase text-ink-muted">Delayed</span>}
            mark={<BlankStamp className="-mx-6"><span className="font-display text-5xl font-black uppercase text-ink-muted">Delayed</span></BlankStamp>}>
            <button type="button" onClick={reset} className={pillClass(true)}>Try again</button>
          </StubContent>
        }>
        <div className="flex items-center justify-between gap-4">
          <TicketLabel as="span">Admit one</TicketLabel>
          <TicketLabel as="span">Please hold</TicketLabel>
        </div>
        <h1 className="font-display text-5xl font-black uppercase leading-[0.85] text-balance sm:text-6xl md:text-7xl">This page couldn’t load right now</h1>
        <p className="text-sm leading-relaxed">
          {paused ? PAUSE_MESSAGE : 'Something went wrong fetching its data. Please try again in a moment.'}
        </p>
        <TicketRows rows={[
          { label: 'Home', value: <Link href="/" className="underline-offset-2 hover:underline">Go to the homepage</Link> },
          { label: 'Years', value: <Link href="/years" className="underline-offset-2 hover:underline">Browse every year since 1928</Link> },
          { label: 'Awards', value: <Link href="/categories" className="underline-offset-2 hover:underline">Browse by category</Link> },
        ]} />
      </Ticket>
    </div>
  );
}
