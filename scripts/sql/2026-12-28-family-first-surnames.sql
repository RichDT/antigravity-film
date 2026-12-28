-- Family-first names (Korean, Chinese, Vietnamese): store the family name as the surname. Approved by Rich 2026-12-28.
-- 31 people had the given name stored as the surname; 99 had no surname. Displayed names (people.name) do not change.
-- RUN ONLY AFTER the 2026-12-28 release is live (before it, the expandable credits list flips these names).
-- Pages to refresh: /person/<each id below>; films 39, 160, 338, 948, 985, 1106, 1161, 1263, 1290, 1383, 1398, 1416, 1605, 5719, 5913, 6011, 6516, 6787, 7009, 7136, 7547, 8322, 8452, 8594, 10727, 11428, 13382, 13533, 13933, 13981, 18465, 20933, 20937, 20973, 20995, 21007, 25989, 25992, 26026;
--   years 1992, 1993, 1994, 1995, 1996, 1997, 2000, 2001, 2002, 2003, 2004, 2005, 2007, 2010, 2011, 2014, 2015, 2018, 2019, 2021, 2022, 2025, 2026; /categories/* for acting, directing, international-feature, live-action-feature, original screenplay; /picks
-- Undo: UPDATE people p SET first_name=b.first_name, middle_name=b.middle_name, last_name=b.last_name, is_inverted_name=b.is_inverted_name
--       FROM backup_family_first_surnames_20261228 b WHERE b.person_id=p.person_id;
CREATE TABLE backup_family_first_surnames_20261228 AS
  SELECT person_id, name, first_name, middle_name, last_name, is_inverted_name FROM people
  WHERE person_id IN (14015,17177,5560,7960,32225,7957,14007,7033,3090,7958,6786,7956,7959,2179,7963,6253,13945,7964,2181,6788,6631,6251,7962,7961,2180,5788,7525,24220,2182,2761,5619,35941,26586,27130,38292,38606,27134,34308,35384,22783,36359,38609,37257,35887,26861,36349,36356,18025,38156,27133,35188,22808,26858,26863,38612,26237,27137,36358,36344,35939,36346,36360,27132,26859,36362,34949,36352,27138,32559,38615,38613,27128,27131,26855,26856,36345,36351,26857,25152,38608,22390,26231,36357,27136,38604,36361,26233,27129,36348,38611,22451,35372,17935,32487,39830,26854,33630,38610,26232,36347,38605,36354,38971,34947,22403,34948,36350,35938,32867,36355,27224,27135,32489,32557,26238,22450,37582,32521,22599,38614,32497,32499,22391,36353,38607,35787,26190,32294,17276,26239);
ALTER TABLE backup_family_first_surnames_20261228 ENABLE ROW LEVEL SECURITY;
UPDATE people SET last_name = split_part(name, ' ', 1), first_name = substr(name, strpos(name, ' ') + 1), middle_name = NULL, is_inverted_name = true
  WHERE person_id IN (SELECT person_id FROM backup_family_first_surnames_20261228);
UPDATE site_data_version SET version = version + 1, updated_at = now() WHERE id = 1;
