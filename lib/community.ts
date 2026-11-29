'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F+', 'F', 'F-'] as const;
/** Rich's full scale, best to worst: each whole grade, then the split grade between it and the next (e.g. B//B-). */
export const GRADE_SCALE = GRADES.flatMap((g, i) => (i < GRADES.length - 1 ? [g, `${g}//${GRADES[i + 1]}`] : [g])) as readonly string[];
export const QUALITY_LEVELS: Record<string, string> = { A: 'Excellent', B: 'Good', C: 'OK', D: 'Bad', F: 'Abysmal' };
export const COMMENT_MAX = 280;
/** Reviews brought in by the importer keep their full length (also when edited later); new takes stay at COMMENT_MAX. */
export const IMPORTED_TAKE_MAX = 20000;
export const takeMax = (importedFrom?: string | null) => (importedFrom ? IMPORTED_TAKE_MAX : COMMENT_MAX);
/** Display names for the sites a take can be imported from. */
export const IMPORT_SOURCES: Record<string, string> = { letterboxd: 'Letterboxd', imdb: 'IMDb', csv: 'a CSV file' };
export type FilmStatus = 'want' | 'seen';
export interface CommunityStats { want_count: number; seen_count: number; rating_count: number; rating_median: string | null }

/** The signed-in member's id, profile handle, and their want/seen statuses — kept in sync with auth changes. */
export function useMember() {
  const [userId, setUserId] = useState<string | null>(null);
  const [handle, setHandle] = useState<string | null>(null);
  const [statuses, setStatuses] = useState<Record<number, FilmStatus>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    async function load(uid: string | undefined) {
      if (!uid) { if (!cancelled) { setUserId(null); setHandle(null); setStatuses({}); setReady(true); } return; }
      const [{ data: prof }, { data: rows }] = await Promise.all([
        supabase.from('profiles').select('handle').eq('user_id', uid).maybeSingle(),
        supabase.from('user_film_status').select('film_id, status'),
      ]);
      if (cancelled) return;
      setUserId(uid);
      setHandle(prof?.handle ?? null);
      setStatuses(Object.fromEntries((rows ?? []).map(r => [r.film_id, r.status as FilmStatus])));
      setReady(true);
    }
    supabase.auth.getSession().then(({ data }) => load(data.session?.user?.id));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { load(session?.user?.id); });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, []);

  /** Set (or clear, with null) this member's status for a film. Optimistic, reverts on failure. */
  const setStatus = useCallback(async (filmId: number, status: FilmStatus | null) => {
    if (!userId) return false;
    const prev = statuses[filmId];
    setStatuses(s => { const n = { ...s }; if (status) n[filmId] = status; else delete n[filmId]; return n; });
    const supabase = createClient();
    const { error } = status
      ? await supabase.from('user_film_status').upsert({ user_id: userId, film_id: filmId, status, updated_at: new Date().toISOString() })
      : await supabase.from('user_film_status').delete().eq('user_id', userId).eq('film_id', filmId);
    if (error) {
      setStatuses(s => { const n = { ...s }; if (prev) n[filmId] = prev; else delete n[filmId]; return n; });
      return false;
    }
    return true;
  }, [userId, statuses]);

  return { userId, handle, statuses, setStatus, ready };
}

/** Public, anonymous totals for a set of films (want / seen counts, rating median). */
export function useCommunityStats(filmIds: number[]) {
  const [stats, setStats] = useState<Record<number, CommunityStats>>({});
  const key = filmIds.join(',');
  useEffect(() => {
    if (!filmIds.length) return;
    createClient().rpc('film_community_stats', { film_ids: filmIds }).then(({ data }) => {
      if (data) setStats(Object.fromEntries((data as (CommunityStats & { film_id: number })[]).map(r => [r.film_id, r])));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return stats;
}

/** Save a quick review: a grade (optional) and a short take (optional). */
export async function saveQuickReview(userId: string, filmId: number, grade: string | undefined, take: string): Promise<string | null> {
  const supabase = createClient();
  if (grade) {
    const { error } = await supabase.from('user_ratings').upsert({ user_id: userId, film_id: filmId, grade, updated_at: new Date().toISOString() });
    if (error) return error.message;
  }
  const body = take.trim();
  if (body) {
    // One take per member per film: a new take replaces the existing one
    const { error } = await supabase.from('film_comments').upsert({ user_id: userId, film_id: filmId, body }, { onConflict: 'user_id,film_id' });
    if (error) return error.message.includes('Too many') ? 'You’ve posted a lot in the last hour — please try again later.' : error.message;
  }
  return null;
}

/** The admin's grade (and review text) is Rich's official grade — saved to reviews, never to community ratings. */
export async function saveRichGrade(filmId: number, grade: string | undefined, reviewText?: string): Promise<string | null> {
  const res = await fetch('/api/admin/grade', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filmId, grade: grade ?? null, reviewText: reviewText?.trim() || undefined }),
  });
  if (res.ok) return null;
  const body = await res.json().catch(() => ({}));
  return body.error ?? 'Couldn’t save your grade.';
}

