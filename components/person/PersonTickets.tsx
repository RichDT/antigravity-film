// A person page's header tickets: one compact ticket per Rich Picks win (or, for someone never a winner, per
// nomination), most recent first, up to a limit. Display only: every figure comes from data the page loads.
import Link from "next/link";
import { Ticket, TicketLabel, GradeLine } from "@/components/admit-one/ticket";

export type PersonTicketItem = {
  key: string;
  year: number;
  win: boolean;
  filmId: number;
  film: string;
  category: string;
  categoryHref: string;
  role?: string | null;
  grade?: string | null;
};

export function PersonTickets({ items, more }: { items: PersonTicketItem[]; more: number }) {
  if (!items.length) return null;
  const wins = items[0].win;
  return (
    <div className="flex flex-col gap-3">
      {items.map(t => (
        <Ticket
          key={t.key}
          grade={t.grade}
          className="rounded-[14px] [&>div:first-child]:gap-2 [&>div:first-child]:px-5 [&>div:first-child]:py-4 [&>div:last-child]:px-4 [&>div:last-child]:py-3 [&>div:last-child]:gap-1 max-md:[&>div:last-child]:flex-row max-md:[&>div:last-child]:items-center md:[&>div:last-child]:w-28 [&>div:last-child]:rounded-b-[14px] md:[&>div:last-child]:rounded-r-[14px] md:[&>div:last-child]:justify-center"
          stub={
            <>
              <TicketLabel className="text-[9px]">Grade</TicketLabel>
              <GradeLine grade={t.grade} className="text-3xl" />
              {t.grade
                ? <Link href={`/film/${t.filmId}#review`} className="text-[9px] uppercase tracking-ticket text-ink-muted hover:text-ink">Review</Link>
                : <span className="text-[9px] uppercase tracking-ticket text-ink-muted">Not reviewed</span>}
            </>
          }
        >
          <div className="flex items-center justify-between gap-3">
            <TicketLabel as="span" className="text-[9px]">{t.win ? "Rich Picks win" : "Rich Picks nominee"}</TicketLabel>
            <TicketLabel as="span" className="text-[9px]">{t.year}</TicketLabel>
          </div>
          <h2 className={`font-display font-black uppercase leading-[0.88] text-balance break-words ${t.film.length > 24 ? "text-2xl" : "text-3xl"}`}>
            <Link href={`/film/${t.filmId}`} className="hover:opacity-75">{t.film}</Link>
          </h2>
          <p className="text-xs text-ink-muted">
            <Link href={t.categoryHref} className="text-ink hover:underline">{t.category}</Link>
            {t.role ? <> · {/actor|actress/i.test(t.category) ? `as ${t.role}` : t.role}</> : null}
          </p>
        </Ticket>
      ))}
      {more > 0 && (
        <a href="#awards" className="self-end text-[11px] uppercase tracking-ticket text-muted-foreground hover:text-foreground">
          + {more} more {wins ? (more === 1 ? "win" : "wins") : (more === 1 ? "nomination" : "nominations")} below ↓
        </a>
      )}
    </div>
  );
}
