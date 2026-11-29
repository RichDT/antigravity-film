import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { query } from '@/lib/db';
import { matchFilms, rememberFilm } from '@/lib/import/match';
import { MEMBER_GRADES } from '@/lib/import/grades';

/**
 * Saves one batch of a member's import (the browser sends an export in batches of up to 200 films).
 * Films we don't have are created. Grades, seen/want status and reviews (as takes) are saved for the
 * signed-in member only. What they already have on Rich Picks is kept unless they asked to replace grades.
 */

export const maxDuration = 60;

const SOURCES = new Set(['letterboxd', 'imdb', 'csv']);
const BATCH_MAX = 200;
const NEW_FILMS_PER_DAY = 3000;
const TAKE_MAX = 20000;

interface Item { title: string; originalTitle?: string; year: number | null; directors: string[]; grade: string | null; review: string | null; seen: boolean; want: boolean }

function clean(raw: unknown): Item | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const title = typeof r.title === 'string' ? r.title.trim().slice(0, 300) : '';
  if (!title) return null;
  const year = Number.isInteger(r.year) && (r.year as number) >= 1870 && (r.year as number) <= 2100 ? (r.year as number) : null;
  const directors = Array.isArray(r.directors) ? r.directors.filter((d): d is string => typeof d === 'string').map(d => d.trim().slice(0, 200)).filter(Boolean).slice(0, 10) : [];
  const grade = typeof r.grade === 'string' && MEMBER_GRADES.includes(r.grade) ? r.grade : null;
  const review = typeof r.review === 'string' && r.review.trim() ? r.review.trim() : null;
  const originalTitle = typeof r.originalTitle === 'string' && r.originalTitle.trim() ? r.originalTitle.trim().slice(0, 300) : undefined;
  return { title, originalTitle, year, directors, grade, review, seen: r.seen === true || !!grade || !!review, want: r.want === true };
}

let blocked: { at: number; terms: string[] } | null = null;
async function blockedTerms() {
  if (blocked && Date.now() - blocked.at < 10 * 60 * 1000) return blocked.terms;
  const { rows } = await query(`SELECT term FROM blocked_terms`);
  blocked = { at: Date.now(), terms: rows.map(r => r.term as string) };
  return blocked.terms;
}
const hasBlocked = (s: string, terms: string[]) => {
  const t = ` ${s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')} `;
  return terms.some(term => new RegExp(`(^|\\s)${term}s?($|\\s)`).test(t));
};

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in to import.' }, { status: 401 });

  let body: { source?: string; items?: unknown[]; replaceGrades?: boolean };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Bad request.' }, { status: 400 }); }
  const source = body.source ?? '';
  if (!SOURCES.has(source)) return NextResponse.json({ error: 'Unknown source.' }, { status: 400 });
  if (!Array.isArray(body.items) || body.items.length > BATCH_MAX) return NextResponse.json({ error: `Send at most ${BATCH_MAX} films at a time.` }, { status: 400 });
  const items = body.items.map(clean).filter((x): x is Item => !!x);
  const replace = body.replaceGrades === true;

  const { rows: prof } = await query(`SELECT handle FROM profiles WHERE user_id = $1`, [user.id]);
  if (!prof.length) return NextResponse.json({ error: 'Set a public handle on your account page first.' }, { status: 400 });

  // ── match, then create the films we don't have ──
  const ids = await matchFilms(items);
  const terms = await blockedTerms();
  const toCreate = items.map((it, i) => ({ it, i })).filter(({ i }) => ids[i] == null);
  const notCreated: { title: string; reason: string }[] = [];
  const created: { id: number; title: string; year: number | null }[] = [];
  if (toCreate.length) {
    const { rows: [{ n }] } = await query(`SELECT count(*)::int AS n FROM films WHERE added_by = $1 AND created_at > now() - interval '1 day'`, [user.id]);
    let room = Math.max(0, NEW_FILMS_PER_DAY - n);
    for (const { it, i } of toCreate) {
      if (hasBlocked(it.title, terms)) { notCreated.push({ title: it.title, reason: 'title not allowed' }); continue; }
      if (room <= 0) { notCreated.push({ title: it.title, reason: 'daily limit on new films reached; import again tomorrow' }); continue; }
      const { rows } = await query(
        `INSERT INTO films (title, original_title, release_year, added_via, added_by) VALUES ($1, $2, $3, $4, $5) RETURNING film_id`,
        [it.title, it.originalTitle ?? null, it.year, `import:${source}`, user.id]);
      ids[i] = rows[0].film_id;
      rememberFilm(rows[0].film_id, it.title, it.year);
      if (it.originalTitle) rememberFilm(rows[0].film_id, it.originalTitle, it.year);
      created.push({ id: rows[0].film_id, title: it.title, year: it.year });
      room--;
    }
  }

  const rows = items.map((it, i) => ({ ...it, filmId: ids[i] })).filter((r): r is Item & { filmId: number } => r.filmId != null);
  const uid = user.id;

  // ── seen / want ──
  const seenIds = rows.filter(r => r.seen).map(r => r.filmId);
  const wantIds = rows.filter(r => r.want && !r.seen).map(r => r.filmId);
  const seenRes = seenIds.length ? await query(
    `INSERT INTO user_film_status (user_id, film_id, status, updated_at) SELECT $1, unnest($2::int[]), 'seen', now()
     ON CONFLICT (user_id, film_id) DO UPDATE SET status = 'seen', updated_at = now() WHERE user_film_status.status <> 'seen'`, [uid, seenIds]) : { rowCount: 0 };
  const wantRes = wantIds.length ? await query(
    `INSERT INTO user_film_status (user_id, film_id, status, updated_at) SELECT $1, unnest($2::int[]), 'want', now()
     ON CONFLICT (user_id, film_id) DO NOTHING`, [uid, wantIds]) : { rowCount: 0 };

  // ── grades ──
  const graded = rows.filter(r => r.grade);
  const gradeRes = graded.length ? await query(
    `INSERT INTO user_ratings (user_id, film_id, grade, updated_at) SELECT $1, f, g, now() FROM unnest($2::int[], $3::text[]) AS t(f, g)
     ON CONFLICT (user_id, film_id) DO ${replace ? 'UPDATE SET grade = EXCLUDED.grade, updated_at = now() WHERE user_ratings.grade <> EXCLUDED.grade' : 'NOTHING'}`,
    [uid, graded.map(r => r.filmId), graded.map(r => r.grade)]) : { rowCount: 0 };

  // ── reviews become takes, one at a time so one refused review doesn't stop the rest ──
  let takes = 0;
  const takesSkipped: { title: string; reason: string }[] = [];
  for (const r of rows.filter(x => x.review)) {
    const text = r.review!;
    if (text.length > TAKE_MAX) { takesSkipped.push({ title: r.title, reason: `longer than ${TAKE_MAX.toLocaleString()} characters` }); continue; }
    try {
      const res = await query(
        `INSERT INTO film_comments (user_id, film_id, body, imported_from, imported_at) VALUES ($1, $2, $3, $4, now())
         ON CONFLICT (user_id, film_id) DO NOTHING`, [uid, r.filmId, text, source]);
      if (res.rowCount) takes++; else takesSkipped.push({ title: r.title, reason: 'you already have a take on this film' });
    } catch (e) {
      const msg = e instanceof Error && e.message.includes('language') ? 'includes language that isn’t allowed here' : 'couldn’t be saved';
      takesSkipped.push({ title: r.title, reason: msg });
    }
  }

  return NextResponse.json({
    received: items.length,
    matched: rows.length - created.length,
    created, notCreated,
    seen: seenRes.rowCount ?? 0, want: wantRes.rowCount ?? 0, graded: gradeRes.rowCount ?? 0,
    gradesKept: replace ? 0 : graded.length - (gradeRes.rowCount ?? 0),
    takes, takesSkipped,
  });
}
