import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { getAdminUser } from '@/lib/auth'
import { refreshSiteData } from '@/lib/refresh-site'

// Rich's call on whether a film's screenplay is original or adapted. Beats every automatic source
// (see lib/screenplay-source.ts). source: 'original' | 'adapted' sets it; null removes his call, so the
// automatic sources decide again.
export async function POST(request: NextRequest) {
  const user = await getAdminUser()
  if (!user) return NextResponse.json({ error: 'Admin only' }, { status: 403 })

  const { filmId, source } = await request.json()
  const id = parseInt(filmId)
  if (isNaN(id)) return NextResponse.json({ error: 'filmId is required' }, { status: 400 })
  if (source !== null && source !== 'original' && source !== 'adapted') {
    return NextResponse.json({ error: 'source must be original, adapted or null' }, { status: 400 })
  }

  const res = source
    ? await query(`UPDATE films SET screenplay_source = $2, screenplay_source_basis = 'manual' WHERE film_id = $1`, [id, source])
    // Clearing a manual call: drop it; a Wikipedia "Based on" value can be found again on the next backfill
    : await query(`UPDATE films SET screenplay_source = NULL, screenplay_source_basis = NULL WHERE film_id = $1 AND screenplay_source_basis = 'manual'`, [id])
  if (!res.rowCount && source) return NextResponse.json({ error: 'Film not found' }, { status: 404 })

  // The film's page and the pages of everyone nominated for it show the screenplay rows
  const people = await query(
    `SELECT DISTINCT np.person_id FROM nominations n JOIN nomination_people np USING (nomination_id) WHERE n.film_id = $1`, [id])
  await refreshSiteData({ films: [id], people: people.rows.map((r: any) => r.person_id) })
  return NextResponse.json({ ok: true })
}
