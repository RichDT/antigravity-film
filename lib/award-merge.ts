/**
 * How an award page groups one achievement that awards bodies filed differently.
 *
 * - Sibling categories: Original / Adapted Screenplay, and leading / supporting for one performer. When Rich
 *   placed a film in one of them, another body's nomination in the sibling is the same work seen from a slant:
 *   it shows as a slant badge on Rich's entry, not as an entry of its own.
 * - The Grammys honor music released up to the end of September, so a film's score or songs are often
 *   nominated a season after everyone else's. Those join the film's own entry for that music.
 */
const SIBLINGS: Record<string, string> = {
  'Screenplay (Original)': 'Screenplay (Adapted)',
  'Screenplay (Adapted)': 'Screenplay (Original)',
  'Actor in a Leading Role': 'Actor in a Supporting Role',
  'Actor in a Supporting Role': 'Actor in a Leading Role',
  'Actress in a Leading Role': 'Actress in a Supporting Role',
  'Actress in a Supporting Role': 'Actress in a Leading Role',
};
export const siblingCategory = (name: string): string | undefined => SIBLINGS[name];

type Entry = { category_name: string; year: number; film_id?: number; hasRichPick?: boolean; considered?: boolean; allNominationIds: number[]; contributingOrgs: string[]; people?: any[] };

/** Folds each entry Rich isn't part of into his (or his consideration's) entry in the sibling category. */
export function foldSiblings(map: Map<string, any>) {
  const ofRich = (e: Entry) => !!(e.hasRichPick || e.considered);
  for (const [key, e] of [...map] as [string, Entry][]) {
    const sibling = siblingCategory(e.category_name);
    if (!sibling || ofRich(e)) continue;
    const acting = /^Act/.test(sibling);
    const home = ([...map.values()] as Entry[]).find(t => ofRich(t) && t.category_name === sibling && t.year === e.year && t.film_id === e.film_id
      && (!acting || !t.people || !!e.people?.some(p => t.people!.some(x => x.id === p.id))));
    if (!home) continue;
    home.allNominationIds.push(...e.allNominationIds);
    for (const o of e.contributingOrgs) if (!home.contributingOrgs.includes(o)) home.contributingOrgs.push(o);
    if (home.people && !acting) for (const p of e.people ?? []) if (!home.people.some(x => x.id === p.id)) home.people.push(p);
    map.delete(key);
  }
}

type Row = { org_name: string; year: number; film_id?: number; song_title?: string | null };

/** The year each nomination is shown under: its own, or for a late Grammy the season the same music was honored in. */
export function displayYears<T extends Row>(rows: T[], category: (r: T) => string): Map<T, number> {
  const song = (r: T) => (r.song_title ?? '').toLowerCase();
  return new Map(rows.map(r => {
    if (r.org_name !== 'Grammy') return [r, r.year];
    const same = rows.filter(o => o !== r && o.org_name !== 'Grammy' && o.film_id === r.film_id && category(o) === category(r) && song(o) === song(r));
    return [r, !same.some(o => o.year === r.year) && same.some(o => o.year === r.year - 1) ? r.year - 1 : r.year];
  }));
}
