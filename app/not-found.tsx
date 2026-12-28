import type { Metadata } from "next";
import Link from "@/components/site-link";
import { BlankStamp, StubContent, Ticket, TicketLabel, TicketRows, pillClass } from "@/components/admit-one/ticket";

export const metadata: Metadata = { title: "Page not found | Rich Picks", alternates: { canonical: null } };

/** A ticket whose stamp was never struck. */
export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 md:px-8 md:py-24 xl:px-0">
      <Ticket sideFrom="lg" bodyClassName="justify-between"
        stub={
          <StubContent label="Grade" line={<span className="flex h-20 items-center font-display text-6xl font-black text-ink-muted">404</span>}
            mark={<BlankStamp className="-mx-6"><span className="font-display text-7xl font-black text-ink-muted">404</span></BlankStamp>}>
            <Link href="/" className={pillClass(true)}>Go to the homepage</Link>
          </StubContent>
        }>
        <div className="flex items-center justify-between gap-4">
          <TicketLabel as="span">Admit one</TicketLabel>
          <TicketLabel as="span">No. 404</TicketLabel>
        </div>
        <h1 className="font-display text-6xl font-black uppercase leading-[0.85] text-balance sm:text-7xl md:text-8xl">Page not found</h1>
        <p className="text-sm leading-relaxed">There’s nothing showing at this address. The link may be out of date, or the address may have a typo.</p>
        <TicketRows rows={[
          { label: "Search", value: <Link href="/search" className="underline-offset-2 hover:underline">Find a film or a person</Link> },
          { label: "Years", value: <Link href="/years" className="underline-offset-2 hover:underline">Browse every year since 1928</Link> },
          { label: "Awards", value: <Link href="/categories" className="underline-offset-2 hover:underline">Browse by category</Link> },
        ]} />
      </Ticket>
    </div>
  );
}
