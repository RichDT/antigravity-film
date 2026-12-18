-- Rich's reviews count as "seen" on his own account (Rich, 2026-12-17: "For my account, reviewing via
-- admin is reviewing in general").
--
-- 1. A trigger on reviews: whenever a film gets a grade or review text, every admin account gets the film
--    marked 'seen' in user_film_status (replacing 'want'). Covers every write path: the admin review form,
--    the site's grade widgets, scripts and imports.
-- 2. A one-time backfill for the reviews that already exist, dated with the review's own date.
--
-- Apply on release day (the weekly release task runs it), not before: the checkmarks go live the moment
-- this runs. Deleting a review leaves the 'seen' mark alone.

BEGIN;

CREATE OR REPLACE FUNCTION public.mark_admin_review_seen() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.grade IS NULL AND coalesce(NEW.review_text, '') = '' THEN
    RETURN NEW;
  END IF;
  INSERT INTO user_film_status (user_id, film_id, status, updated_at)
  SELECT ur.user_id, NEW.film_id, 'seen', now() FROM user_roles ur WHERE ur.role = 'admin'
  ON CONFLICT (user_id, film_id) DO UPDATE SET status = 'seen', updated_at = now()
    WHERE user_film_status.status <> 'seen';
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.mark_admin_review_seen() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reviews_mark_admin_seen ON reviews;
CREATE TRIGGER reviews_mark_admin_seen
  AFTER INSERT OR UPDATE OF grade, review_text ON reviews
  FOR EACH ROW EXECUTE FUNCTION public.mark_admin_review_seen();

INSERT INTO user_film_status (user_id, film_id, status, updated_at)
SELECT ur.user_id, rv.film_id, 'seen', coalesce(rv.updated_at, now())
FROM reviews rv CROSS JOIN user_roles ur
WHERE ur.role = 'admin' AND (rv.grade IS NOT NULL OR coalesce(rv.review_text, '') <> '')
ON CONFLICT (user_id, film_id) DO UPDATE SET status = 'seen', updated_at = EXCLUDED.updated_at
  WHERE user_film_status.status <> 'seen';

COMMIT;
