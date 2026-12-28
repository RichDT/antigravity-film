-- Rich's grades from the old blog for 2005–2007 and 2012–2014 (approved 2026-12-27, with five of them revised by Rich).
-- Run ONLY once the release with feat/partly-graded-years (lib/home-rank.ts, PARTLY_GRADED) is live; before that they
-- would reorder those years. Then refresh the films' pages, /year/2005–2007 and 2012–2014, /, /years, /about, /search.
-- Undo: set grade back to NULL for these film_ids, and delete the rows for 524 and 676.
BEGIN;
UPDATE reviews r SET grade = v.g, updated_at = now()
FROM (VALUES
  (26182, 'C'),
  (109, 'B'),
  (26183, 'C'),
  (118, 'A-'),
  (123, 'B+'),
  (93, 'B'),
  (92, 'A'),
  (82, 'C'),
  (65, 'B'),
  (99, 'B'),
  (122, 'B-'),
  (8904, 'C-//D+'),
  (172, 'B-'),
  (147, 'B+'),
  (187, 'B-'),
  (7259, 'B-'),
  (26184, 'C-//D+'),
  (26185, 'C-'),
  (26186, 'B'),
  (140, 'B'),
  (131, 'C'),
  (182, 'A-//B+'),
  (164, 'B'),
  (142, 'B-//C+'),
  (186, 'B+'),
  (155, 'A-//B+'),
  (134, 'C+'),
  (177, 'A-'),
  (183, 'A-'),
  (21, 'A+//A'),
  (534, 'B-'),
  (13740, 'C'),
  (542, 'B+'),
  (516, 'A-//B+'),
  (523, 'B+'),
  (537, 'A-'),
  (545, 'C+'),
  (515, 'B-//C+'),
  (497, 'B+//B'),
  (508, 'A-'),
  (556, 'A'),
  (522, 'C'),
  (577, 'A'),
  (604, 'A-//B+'),
  (628, 'B-'),
  (594, 'A'),
  (561, 'A-'),
  (689, 'A-'),
  (686, 'C-'),
  (691, 'A-'),
  (659, 'B//B-')
) v(id, g)
WHERE r.film_id = v.id AND coalesce(r.grade, '') = '';
-- Two more grades from Rich (2026-12-27): Lincoln and The Grand Budapest Hotel, which have no review row yet
INSERT INTO reviews (film_id, grade) VALUES (524, 'A-'), (676, 'A')
ON CONFLICT (film_id) DO UPDATE SET grade = EXCLUDED.grade, updated_at = now() WHERE coalesce(reviews.grade, '') = '';
UPDATE site_data_version SET version = version + 1, updated_at = now() WHERE id = 1;
COMMIT;
