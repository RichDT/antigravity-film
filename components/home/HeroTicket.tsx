// The homepage hero: this year's No. 1 so far as an Admit One ticket, like the share card.
import Link from "next/link";
import { Ticket, TicketLabel, TicketRows, GradeMark, pillClass } from "@/components/admit-one/ticket";

export type HeroFilm = {
  filmId: number; title: string; year: number; grade: string; rank: number;
  directors: string[]; writers: string[]; quote: string | null; hasReview: boolean; stats: string | null;
};

const join = (n: string[]) => n.length < 2 ? (n[0] ?? "") : n.length === 2 ? `${n[0]} & ${n[1]}` : `${n.slice(0, -1).join(", ")} & ${n[n.length - 1]}`;

export function HeroTicket({ f }: { f: HeroFilm }) {
  const dir = join(f.directors), wri = join(f.writers);
  const rows: { label: string; value: React.ReactNode }[] = [];
  if (dir && dir === wri) rows.push({ label: "Dir. & Wri.", value: dir });
  else { if (dir) rows.push({ label: "Dir.", value: dir }); if (wri) rows.push({ label: "Wri.", value: wri }); }
  rows.push({ label: "Rank", value: <Link href={`/year/${f.year}`} className="hover:underline underline-offset-2">No. {f.rank} of {f.year} so far</Link> });
  if (f.stats) rows.push({ label: "Ballot", value: f.stats });
  return (
    <section aria-label={`${f.year}: the best so far`} className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700">
      <Ticket
        stub={
          <>
            <TicketLabel>Grade</TicketLabel>
            <div className="flex flex-1 items-center">
              <GradeMark grade={f.grade} className="text-[8rem] md:text-[9.5rem]" splitClassName="w-40 md:w-52" />
            </div>
            <Link href={f.hasReview ? `/film/${f.filmId}#review` : `/film/${f.filmId}`} className={pillClass(true)}>
              {f.hasReview ? "Read the review" : "View the film"}
            </Link>
          </>
        }
      >
        <div className="flex items-center justify-between gap-4">
          <TicketLabel as="span">Admit one · the year’s best so far</TicketLabel>
          <TicketLabel as="span">{f.year}</TicketLabel>
        </div>
        <h2 className="font-display text-6xl font-black uppercase leading-[0.85] text-balance break-words md:text-8xl">
          <Link href={`/film/${f.filmId}`} className="hover:opacity-80">{f.title}</Link>
        </h2>
        <TicketRows rows={rows} />
        {f.quote && <p className="max-w-prose text-sm leading-relaxed text-pretty">“{f.quote}”</p>}
      </Ticket>
    </section>
  );
}
