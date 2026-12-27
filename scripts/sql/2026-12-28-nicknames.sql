-- Nicknames shown across the site, as First ('Nickname') Last. Approved by Rich on 2026-12-26.
-- RUN ONLY AFTER the release that contains feat/nicknames is live: the older code shows these nicknames twice.
-- Then: refresh the pages of the people and films below (vercel cache invalidate, tags _N_T_/person/<id>, _N_T_/film/<id>,
-- _N_T_/year/<year>, _N_T_/categories/original-song), check them live, and log the change in awards-watch-2026.md.
--   people 525, 433, 6227, 25600, 13236
--   films  748, 897, 1035, 1075, 1142, 1165, 1185, 7523, 7741, 596, 18442, 20852, 20854
--   years  2011, 2013, 2014, 2015, 2018, 2020, 2021, 2022, 2026
-- Undo: restore people and nomination_people from the two backup tables, and insert person 6227 again.
BEGIN;

CREATE TABLE backup_nicknames_20261228_people AS SELECT * FROM people WHERE person_id IN (525, 433, 6227, 25600, 13236);
CREATE TABLE backup_nicknames_20261228_np AS SELECT * FROM nomination_people WHERE person_id IN (433, 6227);
ALTER TABLE backup_nicknames_20261228_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE backup_nicknames_20261228_np ENABLE ROW LEVEL SECURITY;

UPDATE people SET name = 'Stefani (''Lady Gaga'') Germanotta', first_name = 'Stefani', last_name = 'Germanotta', nickname = 'Lady Gaga' WHERE person_id = 525 AND name = 'Lady Gaga';
UPDATE people SET name = 'Agenore (''Age'') Incrocci' WHERE person_id = 25600 AND name = 'Agenore Incrocci';
UPDATE people SET name = 'Masanobu (''Tomi'') Tomita' WHERE person_id = 13236 AND name = 'Masanobu "Tomi" Tomita';

-- D'Mile (6227) and Dernst Emile II (433) are one person: https://en.wikipedia.org/wiki/D%27Mile
-- The suffix stays in last_name so that searching "Dernst Emile II" finds the name without its nickname.
UPDATE people k SET name = 'Dernst (''D''Mile'') Emile II', last_name = 'Emile II', nickname = 'D''Mile',
  wikipedia_url = d.wikipedia_url, birth_date = d.birth_date, gender = d.gender
  FROM people d WHERE k.person_id = 433 AND d.person_id = 6227;
UPDATE nomination_people np SET person_id = 433 WHERE person_id = 6227
  AND NOT EXISTS (SELECT 1 FROM nomination_people x WHERE x.nomination_id = np.nomination_id AND x.person_id = 433);
-- 6227 has no crew, cast, TV, or community-pick rows (checked 2026-12-26); the delete fails if any have appeared
DELETE FROM people WHERE person_id = 6227;

UPDATE site_data_version SET version = version + 1, updated_at = now() WHERE id = 1;
COMMIT;
