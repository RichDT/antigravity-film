// A person page's header tickets: one compact ticket per Rich Picks win (or, for someone never a winner, per
// nomination), most recent first, up to a limit, sectioned by the general category type (Acting, Directing …).
// Display only: every figure comes from data the page loads.
import Link from "@/components/site-link";
import { Trophy } from "lucide-react";
import { Ticket, TicketLabel, StubGrade } from "@/components/admit-one/ticket";
import { HexIcon } from "@/components/admit-one/hex-icon";
import { RankLine } from "@/components/year/YearHeaderExtras";
import { groupIcon } from "@/components/person/group-icons";

export type PersonTicketItem = {
  key: string;
  year: number;
  win: boolean;
  filmId: number;
  film: string;
  category: string;
  categoryHref: string;
  group: string;
  groupLabel: string;
  role?: string | null;
  grade?: string | null;
  /** 2012–2014, for a film without a grade: the film's rank in its year */
  rank?: { rank: number; of: number } | null;
};

function Stub({ t }: { t: PersonTicketItem }) {
  if (!t.grade && t.rank) return (
    <>
      <TicketLabel className="text-[9px] leading-tight">Rank in year</TicketLabel>
      <RankLine rank={t.rank} className="text-3xl" />
      <Link href={`/year/${t.year}`} className="text-[9px] uppercase tracking-ticket text-ink-muted hover:text-ink">of {t.rank.of}</Link>
    </>
  );
  return (
    <>
      <TicketLabel className="text-[9px]">Grade</TicketLabel>
      <StubGrade grade={t.grade} seed={t.filmId} className="text-3xl" stampClassName="w-[66px] h-[76px]" />
      {t.grade
        ? <Link href={`/film/${t.filmId}#review`} className="text-[9px] uppercase tracking-ticket text-ink-muted hover:text-ink">Review</Link>
        : <span className="text-[9px] uppercase tracking-ticket text-ink-muted">Not reviewed</span>}
    </>
  );
}

export function PersonTickets({ items, more }: { items: PersonTicketItem[]; more: number }) {
  if (!items.length) return null;
  const wins = items[0].win;
  // sections in order of each type's most recent ticket
  const sections: { group: string; label: string; items: PersonTicketItem[] }[] = [];
  for (const t of items) {
    const sec = sections.find(s => s.group === t.group);
    if (sec) sec.items.push(t); else sections.push({ group: t.group, label: t.groupLabel, items: [t] });
  }
  return (
    <div className="flex flex-col gap-4">
      {sections.map(sec => (
        <section key={sec.group} className="flex flex-col gap-2.5">
          <h2 className="flex items-center gap-2.5">
            <HexIcon icon={groupIcon(sec.group)} tone="page" size="sm" />
            <span className="font-display text-lg font-black uppercase leading-none">{sec.label}</span>
            <span aria-hidden className="flex-1 border-t border-border" />
          </h2>
          {sec.items.map(t => (
            <Ticket
              key={t.key}
              className="rounded-[14px] md:min-h-[8.75rem] [&>div:first-child]:relative [&>div:first-child]:gap-2 [&>div:first-child]:px-5 [&>div:first-child]:py-4 [&>div:last-child]:px-4 [&>div:last-child]:py-3 [&>div:last-child]:gap-1 max-md:[&>div:last-child]:flex-row max-md:[&>div:last-child]:items-center md:[&>div:last-child]:w-28 md:[&>div:last-child]:px-3 md:[&>div:last-child]:[container-type:size] [&>div:last-child]:rounded-b-[14px] md:[&>div:last-child]:rounded-r-[14px] md:[&>div:last-child]:justify-center"
              stub={<Stub t={t} />}
            >
              {/* the winner's stamp, just left of the perforation */}
              {t.win && (
                <span role="img" aria-label="Won" className="absolute right-3 top-1/2 -translate-y-1/2 max-md:top-4 max-md:translate-y-0 w-8 h-9 clip-hexagon flex items-center justify-center bg-primary">
                  <Trophy className="w-4 h-4 text-stock" strokeWidth={2.25} />
                </span>
              )}
              <div className={`flex items-center gap-2 ${t.win ? "pr-11" : ""}`}>
                <TicketLabel as="span" className="text-[9px]">{t.win ? "Rich Picks win" : "Rich Picks nominee"} · {t.year}</TicketLabel>
              </div>
              <h3 className={`font-display font-black uppercase leading-[0.88] text-balance break-words ${t.win ? "pr-11" : ""} ${t.film.length > 24 ? "text-2xl" : "text-3xl"}`}>
                <Link href={`/film/${t.filmId}`} className="hover:opacity-75">{t.film}</Link>
              </h3>
              <p className={`text-xs text-ink-muted ${t.win ? "pr-11" : ""}`}>
                <Link href={t.categoryHref} className="text-ink hover:underline">{t.category}</Link>
                {t.role ? <> · {/actor|actress/i.test(t.category) ? `as ${t.role}` : t.role}</> : null}
              </p>
            </Ticket>
          ))}
        </section>
      ))}
      {more > 0 && (
        <a href="#awards" className="self-end text-[11px] uppercase tracking-ticket text-muted-foreground hover:text-foreground">
          + {more} more {wins ? (more === 1 ? "win" : "wins") : (more === 1 ? "nomination" : "nominations")} below ↓
        </a>
      )}
    </div>
  );
}
