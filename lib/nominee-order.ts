// The site's one order for nominees (Rich, 2026-12-28): the winner first, then alphabetically by whatever the row
// leads with in large type. People-led categories go by surname (a team by its first), film-led ones by film title,
// and Original Song by song title. Names within a row go by surname too. Pure transforms: no data is changed.
import type { Nominee } from "@/lib/awards";

type Named = { name: string; lastName?: string | null; isOscarBaftaName?: boolean };

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
/** Punctuation doesn't count, so a quotation mark or an apostrophe never moves a name or title. */
const plain = (s: string) => s.replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

/** A title as it's alphabetized: without its opening The, A, or An. */
export const titleKey = (title: string) => plain(title.replace(/^[^\p{L}\p{N}]*(the|an|a)\s+(?=\S)/iu, "")) || title;
export const byTitle = (a: string, b: string) => collator.compare(titleKey(a), titleKey(b)) || collator.compare(a, b);

const SUFFIX = /,?\s+(jr|sr|ii|iii|iv)\.?$/i;
/** A family-first name, as Korean and many Chinese names are written: Sul Kyung-gu, Zo In-sung. */
const FAMILY_FIRST = /^(\p{Lu}\p{Ll}+) \p{Lu}\p{Ll}+-\p{Ll}+$/u;
const PARTICLE = /^(de|di|del|della|von|van|der|den|la|le|lo|du|da|dos|ten|ter|el)$/;

/** The recorded surname (which keeps its particle: "del Toro"), or the end of the name when none is recorded. */
export function surnameOf(p: Named): string {
  if (p.lastName && p.name.toLowerCase().includes(p.lastName.toLowerCase())) return p.lastName;
  if (!p.lastName) { const m = FAMILY_FIRST.exec(p.name); if (m) return m[1]; }
  const words = p.name.replace(SUFFIX, "").trim().split(/\s+/);
  let i = words.length - 1;
  while (i > 1 && PARTICLE.test(words[i - 1])) i--;
  return words.slice(i).join(" ");
}

const surnameKey = (p: Named) => plain(surnameOf(p)) || p.name;
export const bySurname = (a: Named, b: Named) =>
  collator.compare(surnameKey(a), surnameKey(b)) || collator.compare(plain(a.name), plain(b.name));

/** The names a sound team's row is headed by: at most four, those the Oscars or BAFTA named if there are any. */
export function headlineNames<T extends Named>(people: T[]): T[] {
  if (people.length <= 4) return people;
  const named = people.filter(p => p.isOscarBaftaName);
  return named.length > 0 && named.length <= 4 ? named : people.slice(0, 4);
}

/** Ensemble honors a film's whole cast, so its rows are headed by the film too. */
export const isFilmLed = (categoryName: string, group: string) => group === "film" || categoryName === "Ensemble";

/** Whether an award popover leads with the film. It may be for another body's category, so this goes by the name. */
export const popoverFilmLed = (categoryName: string) =>
  /film|picture|^(animated|live-action|international) (feature|short)|^documentary|^ensemble$/i.test(categoryName);

function compareTeams(a: Named[], b: Named[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const c = bySurname(a[i], b[i]);
    if (c) return c;
  }
  return a.length - b.length;
}

/** Orders rows by what they lead with: `title`, or failing that `people`. A row with no names yet leads with its film. */
export function byLead(a: { title?: string; people?: Named[]; film: string }, b: { title?: string; people?: Named[]; film: string }): number {
  const lead = (r: typeof a) => r.title ?? (r.people?.length ? null : r.film);
  const [ta, tb] = [lead(a), lead(b)];
  const first = (r: typeof a, t: string | null) => (t !== null ? titleKey(t) : surnameKey(r.people![0]));
  const c = ta === null && tb === null ? compareTeams(a.people!, b.people!) : collator.compare(first(a, ta), first(b, tb));
  return c || byTitle(a.film, b.film);
}

/** What a nominee's row leads with in this category, for `byLead`. */
export function leadOf(categoryName: string, group: string, n: Nominee) {
  if (isFilmLed(categoryName, group)) return { title: n.film, film: n.film };
  if (categoryName === "Original Song") return { title: n.songTitle ?? n.film, film: n.film };
  const people: Named[] = n.contributors ?? (n.name && n.name !== n.film ? [n] : []);
  return { people: categoryName.startsWith("Sound ") ? headlineNames(people) : people, film: n.film };
}

/** Nominees in the site's order, each with its names by surname and, when it covers several films, those by title. */
export function orderNominees(categoryName: string, group: string, nominees: Nominee[]): Nominee[] {
  return nominees
    .map(n => ({
      ...n,
      ...(n.contributors ? { contributors: [...n.contributors].sort(bySurname) } : {}),
      ...(n.performances ? { performances: [...n.performances].sort((a, b) => byTitle(a.film, b.film)) } : {}),
    }))
    .sort((a, b) => Number(!!b.isWinner) - Number(!!a.isWinner) || byLead(leadOf(categoryName, group, a), leadOf(categoryName, group, b)));
}
