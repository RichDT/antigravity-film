-- Rich's 2006 Ensemble and Documentary Short awards (approved by Rich 2026-12-28).
-- Run once the 2026-12-28 release is live: the pages need its code to place and link the two awards.
-- Source: Rich's July 1, 2007 email, "Awards 2007 from A Year in Film" (film-criticism/2006-awards-list-found.md).
-- Then refresh: /year/2006, /categories, /categories/ensemble, /categories/documentary, /film/{72,109,92,99,118,103,107,102,120},
-- /person/{3390,3391,3393,2878,3593,3592,3596,3598}, /, /years, /about, /search.
begin;
do $$
declare ens int; doc int; ens_canon int; doc_canon int; rp int; n int; r record;
begin
  if exists (select 1 from categories where award_id = 1 and name in ('Ensemble', 'Documentary Short')) then
    raise exception 'already run';
  end if;

  insert into categories (award_id, name, introduced_year, retired_year) values (1, 'Ensemble', 2006, 2006) returning category_id into ens;
  insert into categories (award_id, name, introduced_year, retired_year) values (1, 'Documentary Short', 2006, 2006) returning category_id into doc;

  -- Ensemble is matched with the cast awards of SAG and the National Board of Review, Documentary Short with the Oscars' own.
  -- Its place within today's Documentary is set in lib/category-label.ts.
  select organization_id into rp from canonical_categories where canonical_category_id = 415;
  insert into canonical_categories (organization_id, name) values (rp, 'Ensemble') returning canonical_category_id into ens_canon;
  insert into canonical_categories (organization_id, name) values (rp, 'Documentary Short') returning canonical_category_id into doc_canon;
  insert into category_canonical_map (category_id, canonical_category_id) values (ens, ens_canon), (doc, doc_canon);
  insert into category_mappings (rp_canonical_id, other_canonical_id, match_type) values
    (ens_canon, 430, 'exact'), (ens_canon, 1954, 'exact'), (doc_canon, 4, 'exact');

  -- Ensemble honors the film's cast as a whole, as the list gave it
  insert into nominations (ceremony_id, category_id, film_id, win) values
    (2, ens, 118, true), (2, ens, 72, false), (2, ens, 109, false), (2, ens, 92, false), (2, ens, 99, false);

  for r in select * from (values
      (103, true,  array[3390, 3391], array[3390, 3391]),  -- Rehearsing a Dream
      (107, false, array[3393],       array[2878]),        -- The Blood of Yingzhou District
      (102, false, array[3593],       array[3593, 3592]),  -- Recycled Life
      (120, false, array[3596],       array[3596, 3598])   -- Two Hands
    ) v(film, won, directors, producers)
  loop
    insert into nominations (ceremony_id, category_id, film_id, win) values (2, doc, r.film, r.won) returning nomination_id into n;
    insert into nomination_people (nomination_id, person_id, role_id)
      select n, x, 1512 from unnest(r.directors) x union all select n, x, 1515 from unnest(r.producers) x;
  end loop;

  update site_data_version set version = version + 1, updated_at = now() where id = 1;
end $$;
commit;
