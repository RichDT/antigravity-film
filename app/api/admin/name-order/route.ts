import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { getAdminUser } from '@/lib/auth'
import { familyFirstSplit, givenFirstSplit } from '@/lib/person-name'
import { refreshSiteData } from '@/lib/refresh-site'

// Rich's call on which word of a new person's name is the surname (see lib/person-name.ts). The displayed name never changes.
export async function POST(request: NextRequest) {
  const user = await getAdminUser()
  if (!user) return NextResponse.json({ error: 'Admin only' }, { status: 403 })

  const { personId, familyFirst } = await request.json()
  if (!Number.isInteger(personId) || typeof familyFirst !== 'boolean') {
    return NextResponse.json({ error: 'personId and familyFirst are required' }, { status: 400 })
  }
  const person = await query(`SELECT name FROM people WHERE person_id = $1`, [personId])
  if (!person.rows[0]) return NextResponse.json({ error: 'Person not found' }, { status: 404 })

  const s = familyFirst ? familyFirstSplit(person.rows[0].name) : givenFirstSplit(person.rows[0].name)
  await query(`UPDATE people SET first_name = $2, middle_name = NULL, last_name = $3, is_inverted_name = $4 WHERE person_id = $1`,
    [personId, s.first, s.last, s.familyFirst])

  // Wherever they're listed among nominees or considerations, their place in the order can move
  const [noms, cons] = await Promise.all([
    query(`SELECT DISTINCT n.film_id, ce.year FROM nomination_people np JOIN nominations n USING (nomination_id)
           JOIN ceremonies ce USING (ceremony_id) WHERE np.person_id = $1`, [personId]),
    query(`SELECT DISTINCT film_id, year FROM considerations WHERE position(lower($1) IN lower(detail)) > 0`, [person.rows[0].name]),
  ])
  const rows = [...noms.rows, ...cons.rows]
  await refreshSiteData({
    people: [personId], films: rows.map((r: any) => r.film_id).filter(Boolean), years: rows.map((r: any) => r.year), categories: rows.length > 0,
  })
  return NextResponse.json({ ok: true })
}
