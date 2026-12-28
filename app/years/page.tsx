import { CARD_TONE, type CardTone } from "@/components/admit-one/card-tone";
import type { Metadata } from "next";
import Link from "@/components/site-link";
import { ArrowUp, Trophy } from "lucide-react";
import { Notches } from "@/components/admit-one/ticket";
import { loadLens, type PeerWin } from "@/lib/home-data";
import { loadRichTopPicks } from "@/lib/browse-data";
import { rankYear } from "@/lib/home-rank";

export const metadata: Metadata = { title: "Years · Rich Picks", description: "Every year in one place: Rich’s top film beside everyone else’s." };
export const revalidate = 3600;

const RP_START = 2005;
type Pick = { id: number; title: string; orgs: string[] };

/** One line per film, the most widely picked first. Organizations are alphabetical: none outranks another. */
function byFilm(wins: PeerWin[]): Pick[] {
  const m = new Map<number, Pick>();
  for (const w of wins) {
    const p = m.get(w.film_id) ?? { id: w.film_id, title: w.title, orgs: [] };
    if (!p.orgs.includes(w.org)) p.orgs.push(w.org);
    m.set(w.film_id, p);
  }
  return [...m.values()].map(p => ({ ...p, orgs: p.orgs.sort((a, b) => a.localeCompare(b)) })).sort((a, b) => b.orgs.length - a.orgs.length || a.title.localeCompare(b.title));
}

/** Punched half-circles at the ends of a card's perforation, outlined in the card's own blue or gold. */
const TicketNotches = ({ tone }: { tone: CardTone }) => (
  <>
    {["-left-3.5 [clip-path:inset(0_0_0_calc(50%-2px))]", "-right-3.5 [clip-path:inset(0_calc(50%-2px)_0_0)]"].map(side => (
      <span key={side} aria-hidden className={`absolute -top-3.5 size-7 rounded-full bg-background ${tone === "considering" ? "border-2 border-[#6bb7e6]" : tone === "decided" ? "border-2 border-primary" : ""} ${side}`} />
    ))}
  </>
);

const Stamp = () => <span aria-hidden className="w-7 h-8 shrink-0 clip-hexagon flex items-center justify-center bg-primary"><Trophy className="w-3.5 h-3.5 text-stock" strokeWidth={2.25} /></span>;

/** Back to the top, where the jump buttons are. */
const ToTop = () => (
  <a href="#top" aria-label="Back to the top of the page" className="touch-target shrink-0 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-ticket text-muted-foreground hover:text-foreground"><ArrowUp className="size-3.5" />Top</a>
);

export default async function YearsPage() {
  const [data, rich] = await Promise.all([loadLens(), loadRichTopPicks()]);
  const peers = Map.groupBy(data.peers, p => p.yr);
  const picks = Map.groupBy(rich, p => p.yr);
  const recent = data.summaries.filter(s => s.yr >= RP_START);
  const older = Map.groupBy(data.summaries.filter(s => s.yr < RP_START), s => Math.floor(s.yr / 10) * 10);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 pt-10 pb-24">
      <p className="text-[10px] uppercase tracking-ticket text-muted-foreground">{data.summaries.at(-1)?.yr}–{data.summaries[0]?.yr}</p>
      <h1 className="mt-2 font-display text-7xl md:text-9xl font-black uppercase leading-[0.82]">Years</h1>
      <p className="mt-4 font-reading text-[17px] leading-relaxed text-muted-foreground">Rich’s top film of each year since {RP_START} beside everyone else’s, and the films the awards bodies chose before that.</p>
      <nav aria-label="Jump to" className="mt-6 flex flex-wrap gap-2">
        {[["rich", `${RP_START}–now`], ...[...older.keys()].map(d => [`d${d}`, `${d}s`])].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="px-3 py-1.5 rounded-[6px] border-2 border-dashed border-border font-display text-lg font-black leading-none text-muted-foreground hover:text-foreground hover:border-foreground/40">{label}</a>
        ))}
      </nav>

      <section id="rich" className="mt-12 scroll-mt-28 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {recent.map(s => {
          const won = picks.get(s.yr) ?? [];
          const others = byFilm(peers.get(s.yr) ?? []);
          const considering = !won.length && !s.noms;
          const cardTone: CardTone = considering ? "considering" : won.length ? "decided" : "open";
          const tone = CARD_TONE[cardTone];
          const leader = won.length ? null : rankYear(s.yr, data, 1)[0];
          return (
            <article key={s.yr} className={`stock rounded-[18px] flex flex-col ${tone.card}`}>
              <div className={`flex items-end justify-between gap-3 px-6 pt-5 pb-4 rounded-t-[18px] border-b-2 border-dotted ${tone.top}`}>
                <h2 className="font-display text-6xl font-black leading-[0.8]"><Link href={`/year/${s.yr}`} className="hover:opacity-75">{s.yr}</Link></h2>
                <p className="text-right text-[11px] leading-snug text-ink-muted">
                  {s.reviewed > 0 && <>{s.reviewed} graded<br /></>}
                  {s.noms > 0 ? <>{s.noms} nominations</> : s.unseen > 0 ? <>{s.unseen} to see</> : null}
                </p>
              </div>
              {/* the title sits midway between the year and Elsewhere; the label keeps to the top */}
              <div className="relative min-h-[7.25rem] px-6 py-9 flex flex-col justify-center gap-2">
                <p className="absolute left-6 top-4 text-[10px] uppercase tracking-ticket text-ink-muted">{won.length ? "Rich Picks" : s.noms ? "Nominated · No. 1 so far" : "Considering · No. 1 so far"}</p>
                {won.length ? won.map(w => (
                  <p key={w.film_id} className="flex items-center justify-between gap-4"><Link href={`/film/${w.film_id}`} className="min-w-0 font-display text-2xl font-black uppercase leading-[0.92] text-balance hover:opacity-75">{w.title}</Link><Stamp /></p>
                )) : leader?.filmId ? <Link href={`/film/${leader.filmId}`} className="font-display text-2xl font-black uppercase leading-[0.92] text-balance hover:opacity-75">{leader.film}</Link>
                  : <p className="text-sm text-ink-muted">Nothing graded yet</p>}
              </div>
              <div className="relative px-6 pt-4 pb-5 border-t-2 border-dashed border-perforation">
                <TicketNotches tone={cardTone} />
                <p className="text-[10px] uppercase tracking-ticket text-ink-muted">Elsewhere</p>
                {others.length ? <ul className="mt-1.5 space-y-1.5">
                  {others.map(o => (
                    <li key={o.id} className="text-xs leading-snug">
                      <Link href={`/film/${o.id}`} className="font-semibold hover:underline">{o.title}</Link>
                      {won.some(w => w.film_id === o.id) && <span className="ml-1.5 inline-block align-middle w-2.5 h-3 clip-hexagon bg-primary" role="img" aria-label="Same as Rich" title="Same as Rich" />}
                      <span className="text-ink-muted"> · {o.orgs.join(", ")}</span>
                    </li>
                  ))}
                </ul> : <p className="mt-1.5 text-xs text-ink-muted">No winners yet</p>}
              </div>
            </article>
          );
        })}
      </section>
      <div className="mt-3 flex items-start justify-between gap-4">
        <p className="text-xs text-muted-foreground"><span aria-hidden className="mr-1.5 inline-block align-middle w-2.5 h-3 clip-hexagon bg-primary" />Someone else’s top film was Rich’s too.</p>
        <ToTop />
      </div>

      {[...older].map(([d, ys]) => (
        <section key={d} id={`d${d}`} className="mt-14 scroll-mt-28">
          <div className="flex items-center gap-3 mb-4"><h2 className="font-display text-5xl font-black leading-none">{d}s</h2><span aria-hidden className="flex-1 border-t border-dashed border-foreground/25" /><ToTop /></div>
          <ul className="stock relative rounded-[14px]">
            {/* the years sit on the ticket's stub: one perforation down the whole decade */}
            <span aria-hidden className="absolute inset-y-0 left-24 border-l-2 border-dashed border-perforation"><Notches size="sm" axis="y" /></span>
            {ys.map(s => (
              <li key={s.yr} className="flex gap-9 px-5 py-3 border-b-2 border-dotted border-perforation last:border-b-0">
                <Link href={`/year/${s.yr}`} className="w-16 shrink-0 font-display text-3xl font-black leading-none hover:opacity-75">{s.yr}</Link>
                <ul className="min-w-0 flex-1 flex flex-wrap gap-x-6 gap-y-1.5">
                  {byFilm(peers.get(s.yr) ?? []).map(o => (
                    <li key={o.id} className="leading-tight"><Link href={`/film/${o.id}`} className="font-display text-xl font-extrabold uppercase leading-none hover:opacity-75">{o.title}</Link> <span className="text-xs text-ink-muted">{o.orgs.join(", ")}</span></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
