// Shape a category's considerations like nominations, so the year page's cards and the category
// timeline render them with the same rows. Pure transform: no data is changed.
import { CATEGORY_GROUPS_MAPPING, considerationBadgeKey, type ConsiderationAwards, type ConsiderationEntry, type Nominee } from "@/lib/awards";
import { groupNomineesByPeople } from "@/lib/nominee-groups";
import { byLead, bySurname, leadOf, orderNominees } from "@/lib/nominee-order";

export type ConsiderationRow = { key: string; nominee: Nominee; /** the group to render the row as ("film" when no names are confirmed yet) */ group: string };

const isActingName = (n: string) => { const l = n.toLowerCase(); return l.includes("actor") || l.includes("actress"); };

export function considerationRows(catName: string, entries: ConsiderationEntry[], awards?: ConsiderationAwards): ConsiderationRow[] {
  const group = CATEGORY_GROUPS_MAPPING[catName] || "film";
  const isActing = isActingName(catName);
  const badgesFor = (filmId: number, personName?: string) => {
    const b = awards?.badges[considerationBadgeKey(filmId, personName)];
    return b && Object.keys(b).length > 0 ? b : undefined;
  };

  const byFilm = new Map<number, { title: string; names: string[]; characters: Record<string, string>; roles: Record<string, string>; producers: string[] }>();
  for (const e of entries) {
    if (!byFilm.has(e.film_id)) byFilm.set(e.film_id, { title: e.title, names: [], characters: {}, roles: {}, producers: e.producers ?? [] });
    const f = byFilm.get(e.film_id)!;
    if (e.detail) for (const n of e.detail.split(", ")) {
      if (!f.names.includes(n)) f.names.push(n);
      // character holds the role: a character name for acting, the job elsewhere (Art Direction, screenplay credits)
      if (e.character) (isActing ? f.characters : f.roles)[n] = e.character;
    }
  }

  const personIds = entries[0]?.personIds ?? {};
  const lastNames = entries[0]?.lastNames ?? {};
  const person = (name: string, role?: string) => ({ name, id: personIds[name.toLowerCase()], lastName: lastNames[name.toLowerCase()], ...(role ? { role } : {}) });
  const rows: ConsiderationRow[] = [];
  for (const [filmId, { title, names, characters, roles, producers }] of byFilm) {
    names.sort((a, b) => bySurname(person(a), person(b)));
    if (isActing) {
      for (const name of names) {
        rows.push({
          key: `${filmId}-${name}`, group,
          nominee: {
            name, id: personIds[name.toLowerCase()], film: title, film_id: filmId,
            contributors: [person(name)],
            performances: [{ film: title, character: characters[name], film_id: filmId, nomination_id: 0, badges: badgesFor(filmId, name) }],
          },
        });
      }
    } else if (group === "film") {
      rows.push({ key: String(filmId), group, nominee: { name: title, film: title, film_id: filmId, contributors: producers.length > 0 ? producers.map(name => person(name, "Producer")) : undefined, otherOtherAwards: badgesFor(filmId) } });
    } else if (names.length === 0) {
      // no confirmed names yet: render film-only, like a film-category row
      rows.push({ key: String(filmId), group: "film", nominee: { name: title, film: title, film_id: filmId, otherOtherAwards: badgesFor(filmId) } });
    } else {
      rows.push({ key: String(filmId), group, nominee: { name: names.join(", "), film: title, film_id: filmId, contributors: names.map(n => person(n, roles[n])), otherOtherAwards: badgesFor(filmId) } });
    }
  }
  // the same people under consideration for several films share one row, as nominations do
  const named = groupNomineesByPeople(catName, group, rows.filter(r => r.group !== "film").map(r => r.nominee));
  const keyOf = new Map(rows.map(r => [`${r.nominee.film_id}-${r.nominee.name}`, r.key]));
  // Named rows and film-only rows are ordered together, each by what it leads with (lib/nominee-order.ts)
  return [...named.map(n => ({ key: keyOf.get(`${n.film_id}-${n.name}`) ?? n.name, group, nominee: n })), ...rows.filter(r => r.group === "film")]
    .map(r => ({ ...r, nominee: orderNominees(catName, r.group, [r.nominee])[0] }))
    .sort((a, b) => byLead(leadOf(catName, a.group, a.nominee), leadOf(catName, b.group, b.nominee)));
}
