import { NextResponse } from 'next/server';
import { queryCached as query } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');
  
  if (!q || q.length < 2) {
    return NextResponse.json({ films: [], people: [] });
  }

  // From 3 characters on, matching ignores case, accents, spaces and punctuation (public.search_norm
  // in the DB): "Ryusuke" finds "Hamaguchi Ryūsuke", "Koreeda" finds "Kore-eda", "Wall-E" finds
  // "WALL·E", and people match in either name order ("Hayao Miyazaki" finds "Miyazaki Hayao").
  // Those matches use trigram indexes on film_search_key / person_search_key / search_norm(title),
  // so keep the expressions identical to the indexed ones. Trigram indexes can't serve 1–2 character
  // patterns, so the first keystrokes use a plain case-insensitive match instead.
  const typed = q.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  if (typed.length === 0) {
    return NextResponse.json({ films: [], people: [] });
  }
  const loose = typed.length >= 3;
  const pat = `('%' || public.search_norm($1) || '%')`;
  const titleMatch = (col: string) => (loose ? `public.search_norm(${col}) LIKE ${pat}` : `${col} ILIKE $1`);
  const searchTerm = loose ? q : `%${q}%`;

  try {
    const filmsPromise = query(`
      SELECT 
        f.film_id as id, 
        f.title, 
        f.release_year as year,
        (
          SELECT p.name
          FROM nominations n
          JOIN nomination_people np ON n.nomination_id = np.nomination_id
          JOIN categories c ON n.category_id = c.category_id
          JOIN people p ON np.person_id = p.person_id
          WHERE n.film_id = f.film_id AND c.name IN ('Directing', 'Director')
          LIMIT 1
        ) as director,
        -- when the match came from the original-language or another release title, return that title too
        CASE WHEN ${titleMatch('f.title')} THEN NULL
             WHEN ${titleMatch('f.original_title')} THEN f.original_title
             ELSE (SELECT ft.title FROM film_titles ft WHERE ft.film_id = f.film_id AND ${titleMatch('ft.title')} LIMIT 1)
        END as aka
      FROM films f
      WHERE ${loose
        ? `f.film_id IN (SELECT film_id FROM films WHERE public.film_search_key(title, original_title) LIKE ${pat}
                         UNION
                         SELECT film_id FROM film_titles WHERE public.search_norm(title) LIKE ${pat})`
        : `(f.title ILIKE $1
             OR f.original_title ILIKE $1
             OR EXISTS (SELECT 1 FROM film_titles ft WHERE ft.film_id = f.film_id AND ft.title ILIKE $1))`}
        -- films a member's import added stay out of search until they're verified (given a Wikipedia link)
        AND (f.added_by IS NULL OR f.wikipedia_url IS NOT NULL)
      ORDER BY (${titleMatch('f.title')}) DESC, f.release_year DESC NULLS LAST, f.title ASC
      LIMIT 20
    `, [searchTerm]);

    const peoplePromise = query(`
      SELECT person_id as id, name
      FROM people
      WHERE ${loose ? `public.person_search_key(name, first_name, last_name) LIKE ${pat}` : `name ILIKE $1`}
      -- from 3 characters on, names that start with what was typed come first
      ORDER BY ${loose ? `(strpos(public.person_search_key(name, first_name, last_name), public.search_norm($1)) = 1) DESC,` : ''} name ASC
      LIMIT 20
    `, [searchTerm]);

    const [filmsRes, peopleRes] = await Promise.all([filmsPromise, peoplePromise]);

    return NextResponse.json({
      films: filmsRes.rows,
      people: peopleRes.rows
    });
  } catch (error) {
    console.error('Search API Error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
