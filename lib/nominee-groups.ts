// The same people up for several films in one category and year share one row, their names once and each
// film beneath (Philip Seymour Hoffman in 2007; Roger Deakins, twice, the same year). Pure transform, used for
// Rich Picks nominations, other bodies' nominations, and considerations alike. The exception: a film they won for
// never shares a row with one they didn't (Jonny Greenwood in 2021), so the winner stands alone.
import type { Nominee } from "@/lib/awards";

type Performance = NonNullable<Nominee["performances"]>[number];

/** Categories whose rows are headed by people. Film categories are headed by the film, and songs by the song. */
export const isPeopleLed = (categoryName: string, group: string) => group !== "film" && categoryName !== "Original Song";

const asPerformances = (n: Nominee): Performance[] =>
  n.performances ?? [{ film: n.film, film_id: n.film_id ?? 0, nomination_id: 0, badges: n.otherOtherAwards, win: n.isWinner, source: n.adaptedSource }];

export function groupNomineesByPeople(categoryName: string, group: string, nominees: Nominee[]): Nominee[] {
  if (!isPeopleLed(categoryName, group)) return nominees;
  const out: Nominee[] = [];
  const at = new Map<string, number>();
  for (const n of nominees) {
    const people = n.contributors ?? [];
    // names still to be confirmed ("TBD") are placeholders, not one person
    if (people.length === 0 || people.some(p => /\bTBD\b/i.test(p.name))) { out.push(n); continue; }
    const key = people.map(p => String(p.id ?? p.name.toLowerCase())).sort().join("|") + (n.isWinner ? "|won" : "");
    const i = at.get(key);
    if (i === undefined) { at.set(key, out.length); out.push(n); continue; }
    const first = out[i];
    const performances = [...asPerformances(first), ...asPerformances(n)];
    out[i] = {
      ...first,
      film: performances[0].film,
      film_id: performances[0].film_id || undefined,
      adaptedSource: undefined,
      otherOtherAwards: undefined, // each film carries its own badges
      performances,
    };
  }
  return out;
}

/** The films a winning nominee won for: every one of them, when the same people won for several. */
export function winningFilms(n: Nominee): string[] {
  const won = (n.performances ?? []).filter(p => p.win).map(p => p.film);
  return won.length ? won : [n.film];
}
