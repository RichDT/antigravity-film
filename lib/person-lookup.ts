import { query } from './db';
import { splitForStorage } from './person-name';

/**
 * The other names of everyone with a nickname, as rows of (person_id, name, lname): the nickname itself, and the
 * name without it. `people.name` holds the full form, "Stefani ('Lady Gaga') Germanotta"; this adds "lady gaga"
 * and "stefani germanotta", so either one still finds the person.
 */
export const OTHER_NAMES = `
  SELECT person_id, name, lower(nickname) AS lname FROM people WHERE nickname <> ''
  UNION
  SELECT person_id, name, lower(replace(name, ' (''' || nickname || ''')', '')) FROM people WHERE nickname <> ''`;

/**
 * Finds the people row for a name that came from outside the database (Wikipedia crew, infobox credits),
 * where spelling, accents and name order can differ from ours: "Kang-ho Song" is
 * "Song Kang-ho" (first_name Kang-ho, last_name Song) in people.
 *
 * 1. An exact name match (case-insensitive) wins; with several, the lowest person_id, as before.
 * 2. Otherwise a nickname, or a name without its nickname, when it is one person's.
 * 3. Otherwise a search-key match: public.search_norm(name) equals one of the three keys that
 *    public.person_search_key builds (name; first+last; last+first), each unaccented, lowercased and
 *    stripped of everything but letters and digits. Used only when exactly one person matches.
 * 4. Several search-key matches: no guess. Returns null (the caller creates a person, as before) and logs.
 */
export async function findPersonId(name: string): Promise<number | null> {
  const exact = await query(
    `SELECT person_id FROM people WHERE LOWER(name) = LOWER($1) ORDER BY person_id LIMIT 1`,
    [name]
  );
  if (exact.rows[0]) return exact.rows[0].person_id;

  const other = await query(
    `SELECT DISTINCT person_id FROM (${OTHER_NAMES}) o WHERE public.search_norm($1) <> '' AND public.search_norm(lname) = public.search_norm($1)`,
    [name]
  );
  if (other.rows.length === 1) return other.rows[0].person_id;

  // The LIKE lets the trigram index on person_search_key narrow the rows; the ANY then requires a whole key.
  // search_norm leaves only letters and digits, so the key holds no LIKE wildcards. An empty key (a name with
  // no letters or digits) would match the empty first+last keys of people without split names, so it is skipped.
  const loose = await query(
    `SELECT person_id, name FROM people
     WHERE public.search_norm($1) <> ''
       AND public.person_search_key(name, first_name, last_name) LIKE '%' || public.search_norm($1) || '%'
       AND public.search_norm($1) = ANY (string_to_array(public.person_search_key(name, first_name, last_name), ' '))
     ORDER BY person_id
     LIMIT 5`,
    [name]
  );
  if (loose.rows.length === 1) return loose.rows[0].person_id;
  if (loose.rows.length > 1) {
    console.warn(
      `[person-lookup] "${name}" matches several people by search key; creating a new person instead:`,
      loose.rows.map((r: any) => `#${r.person_id} ${r.name}`).join(', ')
    );
  }
  return null;
}

/** findPersonId, or a new people row when nobody matches. A family-first name gets its surname at once. */
export async function findOrCreatePersonId(name: string): Promise<number> {
  const found = await findPersonId(name);
  if (found !== null) return found;
  return createPerson(name);
}

/** A new people row, with the surname recorded when the spelling settles it. */
export async function createPerson(name: string): Promise<number> {
  const s = splitForStorage(name);
  const res = await query(
    `INSERT INTO people (name, first_name, last_name, is_inverted_name) VALUES ($1, $2, $3, $4) RETURNING person_id`,
    [name, s?.first ?? null, s?.last ?? null, s?.familyFirst ?? false]
  );
  return res.rows[0].person_id;
}
