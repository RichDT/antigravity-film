import { queryCached as query } from './db';

/**
 * Original or adapted screenplay, for placing nominations from awards that don't split the category
 * (Golden Globes "Best Screenplay", and BAFTA, NBR and Spirit before they split theirs). Those external
 * categories map to BOTH Rich Picks screenplay categories, so without this a film page showed the
 * nomination under whichever mapping was read last, often the wrong one.
 *
 * The answer comes only from sources that state it; silence is never read as "original":
 *   1. Rich set it in admin (films.screenplay_source_basis = 'manual').
 *   2. Rich's own nominations or considerations in Screenplay (Original) / (Adapted).
 *   3. Other awards bodies' nominations in categories that map to only one of the two, when they agree.
 *      (They sometimes disagree, e.g. Moonlight and Barbie: Oscars adapted, WGA and BAFTA original;
 *      step 2 settles those.)
 *   4. The film's Wikipedia infobox has a "Based on" field (stored as basis 'wikipedia'; adapted only).
 * Films with none of these show the nomination in a neutral "Screenplay" row instead.
 */
export type ScreenplaySource = 'original' | 'adapted';

export const RP_ORIGINAL = 'Screenplay (Original)';
export const RP_ADAPTED = 'Screenplay (Adapted)';
/** The film-page row for undivided screenplay nominations whose film isn't classified. */
export const NEUTRAL_SCREENPLAY = 'Screenplay';

/** External canonical categories that map exactly to both Rich Picks screenplay categories. */
export async function getUndividedScreenplayCanonicals(): Promise<Set<number>> {
  const res = await query(`
    SELECT m.other_canonical_id AS id
    FROM category_mappings m
    JOIN canonical_categories rp ON rp.canonical_category_id = m.rp_canonical_id
    JOIN organizations o ON o.organization_id = rp.organization_id
    WHERE o.short_name = 'Rich Picks' AND m.match_type = 'exact' AND rp.name IN ($1, $2)
    GROUP BY m.other_canonical_id
    HAVING count(DISTINCT rp.name) = 2`, [RP_ORIGINAL, RP_ADAPTED]);
  return new Set(res.rows.map((r: any) => Number(r.id)));
}

const RESOLVE_SQL = `
  WITH ids AS (SELECT unnest($1::int[]) AS film_id),
  rp_canon AS (
    SELECT rp.canonical_category_id AS id, rp.name
    FROM canonical_categories rp JOIN organizations o ON o.organization_id = rp.organization_id
    WHERE o.short_name = 'Rich Picks' AND rp.name IN ($2, $3)
  ),
  -- External canonicals that map exactly to ONE of the two Rich Picks screenplay categories
  split_canon AS (
    SELECT m.other_canonical_id AS id, min(rc.name) AS rp_name
    FROM category_mappings m JOIN rp_canon rc ON rc.id = m.rp_canonical_id
    WHERE m.match_type = 'exact'
    GROUP BY m.other_canonical_id
    HAVING count(DISTINCT rc.name) = 1
  ),
  rich AS (
    SELECT x.film_id, bool_or(cat.name = $3) AS adapted, bool_or(cat.name = $2) AS original
    FROM (
      SELECT n.film_id, n.category_id
      FROM nominations n
      JOIN ceremonies ce ON ce.ceremony_id = n.ceremony_id
      JOIN awards a ON a.award_id = ce.award_id
      JOIN organizations o ON o.organization_id = a.organization_id
      WHERE o.short_name = 'Rich Picks' AND n.film_id = ANY($1::int[])
      UNION ALL
      SELECT c.film_id, c.category_id FROM considerations c WHERE c.film_id = ANY($1::int[])
    ) x
    JOIN categories cat ON cat.category_id = x.category_id
    WHERE cat.name IN ($2, $3)
    GROUP BY x.film_id
  ),
  others AS (
    SELECT n.film_id, bool_or(sc.rp_name = $3) AS adapted, bool_or(sc.rp_name = $2) AS original
    FROM nominations n
    JOIN ceremonies ce ON ce.ceremony_id = n.ceremony_id
    JOIN awards a ON a.award_id = ce.award_id
    JOIN organizations o ON o.organization_id = a.organization_id
    JOIN category_canonical_map ccm ON ccm.category_id = n.category_id
    JOIN split_canon sc ON sc.id = ccm.canonical_category_id
    WHERE o.short_name <> 'Rich Picks' AND n.film_id = ANY($1::int[])
    GROUP BY n.film_id
  )
  SELECT ids.film_id,
    f.screenplay_source, f.screenplay_source_basis,
    rich.adapted AS rich_adapted, rich.original AS rich_original,
    others.adapted AS other_adapted, others.original AS other_original
  FROM ids
  JOIN films f ON f.film_id = ids.film_id
  LEFT JOIN rich ON rich.film_id = ids.film_id
  LEFT JOIN others ON others.film_id = ids.film_id`;

export type ScreenplayBasis = 'manual' | 'rich' | 'awards' | 'wikipedia';
export interface ScreenplayResolution { source: ScreenplaySource; basis: ScreenplayBasis }

/** One unambiguous answer from a pair of flags, or null when neither or both are set. */
function pick(adapted: boolean | null, original: boolean | null): ScreenplaySource | null {
  if (adapted && !original) return 'adapted';
  if (original && !adapted) return 'original';
  return null;
}

export function resolveRow(r: any): ScreenplayResolution | null {
  if (r.screenplay_source_basis === 'manual' && r.screenplay_source) return { source: r.screenplay_source, basis: 'manual' };
  const rich = pick(r.rich_adapted, r.rich_original);
  if (rich) return { source: rich, basis: 'rich' };
  const others = pick(r.other_adapted, r.other_original);
  if (others) return { source: others, basis: 'awards' };
  if (r.screenplay_source_basis === 'wikipedia' && r.screenplay_source === 'adapted') return { source: 'adapted', basis: 'wikipedia' };
  return null;
}

/** The resolved original/adapted status per film; films without a reliable answer are left out. */
export async function getScreenplaySources(filmIds: number[]): Promise<Map<number, ScreenplayResolution>> {
  const ids = [...new Set(filmIds.filter(Number.isFinite))];
  const out = new Map<number, ScreenplayResolution>();
  if (!ids.length) return out;
  const res = await query(RESOLVE_SQL, [ids, RP_ORIGINAL, RP_ADAPTED]);
  for (const r of res.rows) {
    const resolved = resolveRow(r);
    if (resolved) out.set(Number(r.film_id), resolved);
  }
  return out;
}

export { RESOLVE_SQL };

/** The Rich Picks category an undivided screenplay nomination belongs under for this film. */
export function screenplayBucket(resolution: ScreenplayResolution | undefined): string {
  if (!resolution) return NEUTRAL_SCREENPLAY;
  return resolution.source === 'adapted' ? RP_ADAPTED : RP_ORIGINAL;
}
