import { redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/auth'
import { query } from '@/lib/db'
import { getScreenplaySources, getUndividedScreenplayCanonicals } from '@/lib/screenplay-source'
import { ScreenplaySources, type ScreenplayFilm } from '@/components/admin/ScreenplaySources'

export const metadata = { title: 'Screenplays | Admin | Rich Picks' }
export const dynamic = 'force-dynamic'

/**
 * Films nominated in a screenplay award that doesn't split Original from Adapted (Globes, and BAFTA,
 * NBR and Spirit before their splits). Their film and person pages need to know which the screenplay is.
 */
export default async function AdminScreenplaysPage() {
  const user = await getAdminUser()
  if (!user) redirect('/admin/login')

  const undivided = [...await getUndividedScreenplayCanonicals()]
  const res = await query(`
    SELECT f.film_id, f.title, f.release_year, f.wikipedia_url,
           string_agg(DISTINCT o.short_name || ' ' || ce.year, ', ') AS awards
    FROM nominations n
    JOIN category_canonical_map ccm ON ccm.category_id = n.category_id
    JOIN ceremonies ce ON ce.ceremony_id = n.ceremony_id
    JOIN awards a ON a.award_id = ce.award_id
    JOIN organizations o ON o.organization_id = a.organization_id
    JOIN films f ON f.film_id = n.film_id
    WHERE ccm.canonical_category_id = ANY($1::int[])
    GROUP BY f.film_id
    ORDER BY f.release_year DESC, f.title`, [undivided])
  const sources = await getScreenplaySources(res.rows.map((r: any) => r.film_id))
  const films: ScreenplayFilm[] = res.rows.map((r: any) => {
    const s = sources.get(r.film_id)
    return { filmId: r.film_id, title: r.title, year: r.release_year, wikipediaUrl: r.wikipedia_url, awards: r.awards,
             source: s?.source ?? null, basis: s?.basis ?? null }
  })
  return <ScreenplaySources films={films} />
}
