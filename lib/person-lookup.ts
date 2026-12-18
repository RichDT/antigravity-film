import { query } from './db';

/**
 * Finds the people row for a name that came from outside the database (Wikipedia crew, infobox credits),
 * where spelling, accents and name order can differ from ours: "Ryusuke Hamaguchi" is
 * "Hamaguchi Ryūsuke" (first_name Ryūsuke, last_name Hamaguchi) in people.
 *
 * 1. An exact name match (case-insensitive) wins; with several, the lowest person_id, as before.
 * 2. Otherwise a search-key match: public.search_norm(name) equals one of the three keys that
 *    public.person_search_key builds (name; first+last; last+first), each unaccented, lowercased and
 *    stripped of everything but letters and digits. Used only when exactly one person matches.
 * 3. Several search-key matches: no guess. Returns null (the caller creates a person, as before) and logs.
 */
export async function findPersonId(name: string): Promise<number | null> {
  const exact = await query(
    `SELECT person_id FROM people WHERE LOWER(name) = LOWER($1) ORDER BY person_id LIMIT 1`,
    [name]
  );
  if (exact.rows[0]) return exact.rows[0].person_id;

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

/** findPersonId, or a new people row with just the name when nobody matches. */
export async function findOrCreatePersonId(name: string): Promise<number> {
  const found = await findPersonId(name);
  if (found !== null) return found;
  const res = await query(`INSERT INTO people (name) VALUES ($1) RETURNING person_id`, [name]);
  return res.rows[0].person_id;
}
