import { redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/auth'
import { query } from '@/lib/db'
import { FAMILY_NAMES, nameOrder } from '@/lib/person-name'
import { NameOrders, type UnsureName } from '@/components/admin/NameOrders'

export const metadata = { title: 'Names | Admin | Rich Picks' }
export const dynamic = 'force-dynamic'

/** New people whose name could be read either way round, with a film to recognize them by. Everyone added before
 *  2026-12-28 was checked by hand that day, so only later additions are listed. */
export default async function AdminNamesPage() {
  const user = await getAdminUser()
  if (!user) redirect('/admin/login')

  const res = await query(`
    SELECT p.person_id, p.name, p.wikipedia_url,
           (SELECT string_agg(DISTINCT f.title, ', ') FROM films f WHERE f.film_id IN (
              SELECT film_id FROM film_crew WHERE person_id = p.person_id
              UNION SELECT film_id FROM film_cast WHERE person_id = p.person_id
              UNION SELECT n.film_id FROM nominations n JOIN nomination_people np USING (nomination_id) WHERE np.person_id = p.person_id)) AS films
    FROM people p
    WHERE p.last_name IS NULL AND p.created_at >= '2026-12-28' AND split_part(lower(p.name), ' ', 1) = ANY($1::text[])
    ORDER BY p.name`, [FAMILY_NAMES])
  const people: UnsureName[] = res.rows
    .filter((r: any) => nameOrder(r.name) === 'unsure')
    .map((r: any) => ({ id: r.person_id, name: r.name, films: r.films, wikipediaUrl: r.wikipedia_url }))
  return <NameOrders people={people} />
}
