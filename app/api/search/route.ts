import { NextResponse } from 'next/server';
import { queryCached as query } from '@/lib/db';
import { PEOPLE_SQL, SHOW_SQL, type Show } from '@/lib/browse-data';

const PAGE = 20;
const GRADES = ['F-', 'F', 'F+', 'D-', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];

/**
 * Search by name (`q`), and narrow or browse with `show`, `grade` (letters, e.g. AB), `year`, and `sort`.
 * People come back for a name search, and for the filters that cover people too: won, nominated, considering, and
 * (with a name) the year. Grades and the graded and to-see lists are about films alone. `list=people` pages the people.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') ?? '';
  const showParam = searchParams.get('show') ?? '';
  const show = Object.hasOwn(SHOW_SQL, showParam) ? (showParam as Show) : null;
  const letters = (searchParams.get('grade') ?? '').replace(/[^ABCDF]/g, '');
  const year = /^\d{4}$/.test(searchParams.get('year') ?? '') ? Number(searchParams.get('year')) : null;
  const sort = searchParams.get('sort') ?? '';
  const offset = Math.min(20000, Math.max(0, parseInt(searchParams.get('offset') ?? '0', 10) || 0));
  const filtered = !!(show || letters || year);
  const peopleSql = show ? PEOPLE_SQL[show] : undefined;
  const listPeople = searchParams.get('list') === 'people';

  // From 3 characters on, matching ignores case, accents, spaces and punctuation (public.search_norm
  // in the DB): "Kono" finds "Satoshi Kōno", "Koreeda" finds "Kore-eda", "Wall-E" finds
  // "WALL·E", and people match in either name order ("Kang-ho Song" finds "Song Kang-ho").
  // Those matches use trigram indexes on film_search_key / person_search_key / search_norm(title),
  // so keep the expressions identical to the indexed ones. Trigram indexes can't serve 1–2 character
  // patterns, so the first keystrokes use a plain case-insensitive match instead.
  const typed = q.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const hasText = q.length >= 2 && typed.length > 0;
  if (!hasText && !filtered) {
    return NextResponse.json({ films: [], people: [], filmTotal: 0, peopleTotal: 0 });
  }
  const loose = typed.length >= 3;
  const pat = `('%' || public.search_norm($1) || '%')`;
  const titleMatch = (col: string) => (loose ? `public.search_norm(${col}) LIKE ${pat}` : `${col} ILIKE $1`);
  const searchTerm = loose ? q : `%${q}%`;

  const params: any[] = [];
  const add = (v: any) => `$${params.push(v)}`;
  if (hasText) params.push(searchTerm); // $1, as the expressions above expect

  const where: string[] = [];
  if (hasText) {
    const title = loose
      ? `f.film_id IN (SELECT film_id FROM films WHERE public.film_search_key(title, original_title) LIKE ${pat}
                       UNION
                       SELECT film_id FROM film_titles WHERE public.search_norm(title) LIKE ${pat})`
      : `(f.title ILIKE $1
           OR f.original_title ILIKE $1
           OR EXISTS (SELECT 1 FROM film_titles ft WHERE ft.film_id = f.film_id AND ft.title ILIKE $1))`;
    // with a filter on, a director's name finds their films too
    where.push(filtered && loose
      ? `(${title} OR f.film_id IN (SELECT fc.film_id FROM film_crew fc JOIN people p USING (person_id)
           WHERE fc.crew_role = 'Director' AND public.person_search_key(p.name, p.first_name, p.last_name) LIKE ${pat}))`
      : title);
  } else if (!show && !letters) {
    // Browsing a whole year: only films that are linked or that Rich has touched, because some
    // unlinked rows are credits that an old import mistook for films. A search still finds them all.
    where.push(`(f.wikipedia_url IS NOT NULL OR ${SHOW_SQL.graded} OR ${SHOW_SQL.nominated} OR ${SHOW_SQL.unseen})`);
  }
  if (show) where.push(SHOW_SQL[show]);
  if (letters) where.push(`r.grade ~ ${add(`(^|/)\\s*[${letters}]`)}`); // a split grade belongs to both its letters
  if (year) where.push(`f.release_year = ${add(year)}`);
  // films a member's import added stay out of search until they're verified (given a Wikipedia link)
  where.push(`(f.added_by IS NULL OR f.wikipedia_url IS NOT NULL)`);

  const byTitle = `public.search_norm(regexp_replace(lower(f.title), '^(the|an?)\\s+', '')) ASC, f.film_id`;
  const byGrade = () => `(SELECT avg(array_position(${add(GRADES)}::text[], trim(g))) FROM unnest(string_to_array(r.grade, '//')) g) DESC NULLS LAST`;
  // Few 2012–2014 films have grades, so within one of those years the ungraded films follow their rank
  let byRank = '';
  if (sort === 'grade' && year && year >= 2012 && year <= 2014) {
    const { getYearRanks } = await import('@/lib/year-rank');
    const ids = [...(await getYearRanks(year)).entries()].sort((a, b) => a[1].rank - b[1].rank).map(([id]) => id);
    byRank = `array_position(${add(ids)}::int[], f.film_id) ASC NULLS LAST, `;
  }
  const order =
    sort === 'title' ? byTitle
    : sort === 'grade' ? `${byGrade()}, ${byRank}f.release_year DESC NULLS LAST, ${byTitle}`
    : sort === 'oldest' ? `f.release_year ASC NULLS LAST, ${byTitle}`
    : sort === 'newest' || !hasText ? `f.release_year DESC NULLS LAST, ${byTitle}`
    : `(${titleMatch('f.title')}) DESC, f.release_year DESC NULLS LAST, f.title ASC, f.film_id`;

  try {
    const filmsPromise = listPeople ? Promise.resolve({ rows: [] as any[] }) : query(`
      WITH hit AS (
        SELECT f.film_id, nullif(r.grade, '') AS grade, count(*) OVER ()::int AS total, row_number() OVER (ORDER BY ${order}) AS rn
        FROM films f LEFT JOIN reviews r ON r.film_id = f.film_id
        WHERE ${where.join('\n          AND ')}
      ), page AS (SELECT * FROM hit ORDER BY rn LIMIT ${PAGE} OFFSET ${add(offset)}::int)
      SELECT
        f.film_id as id,
        f.title,
        f.release_year as year,
        page.grade,
        page.total,
        (page.grade IS NULL AND EXISTS (SELECT 1 FROM unseen_films u WHERE u.film_id = f.film_id)) AS unseen,
        coalesce((
          SELECT string_agg(p.name, ', ' ORDER BY p.person_id)
          FROM film_crew fc JOIN people p USING (person_id)
          WHERE fc.film_id = f.film_id AND fc.crew_role = 'Director'
        ), (
          SELECT p.name
          FROM nominations n
          JOIN nomination_people np ON n.nomination_id = np.nomination_id
          JOIN categories c ON n.category_id = c.category_id
          JOIN people p ON np.person_id = p.person_id
          WHERE n.film_id = f.film_id AND c.name IN ('Directing', 'Director')
          LIMIT 1
        )) as director,
        -- when the match came from the original-language or another release title, return that title too
        ${hasText ? `CASE WHEN ${titleMatch('f.title')} THEN NULL
             WHEN ${titleMatch('f.original_title')} THEN f.original_title
             ELSE (SELECT ft.title FROM film_titles ft WHERE ft.film_id = f.film_id AND ${titleMatch('ft.title')} LIMIT 1)
        END` : 'NULL'} as aka
      FROM page JOIN films f USING (film_id)
      ORDER BY page.rn
    `, params);

    // People: by name, within the people a filter covers, or both. A year narrows them to that year's films.
    const pParams: any[] = [];
    const pAdd = (v: any) => `$${pParams.push(v)}`;
    if (hasText) pParams.push(searchTerm);
    const wantPeople = !letters && (peopleSql ? true : hasText && !show);
    const inYear = year ? `film_id IN (SELECT film_id FROM films WHERE release_year = ${pAdd(year)})` : 'true';
    const among = peopleSql
      ? `JOIN (SELECT x.person_id FROM (${peopleSql}) x WHERE x.${inYear.replace(/^true$/, 'person_id IS NOT NULL')} GROUP BY 1) m USING (person_id)`
      : year
      ? `JOIN (SELECT person_id FROM film_crew WHERE ${inYear}
               UNION SELECT np.person_id FROM nomination_people np JOIN nominations n USING (nomination_id) WHERE n.${inYear}
               UNION SELECT x.person_id FROM (${PEOPLE_SQL.considering}) x WHERE x.${inYear}) m USING (person_id)`
      : '';
    const nameMatch = !hasText ? 'true' : loose ? `public.person_search_key(p.name, p.first_name, p.last_name) LIKE ${pat}` : `p.name ILIKE $1`;
    const peoplePromise = wantPeople && (!offset || listPeople) ? query(`
      SELECT p.person_id as id, p.name, count(*) OVER ()::int AS total
      FROM people p ${among}
      WHERE ${nameMatch}
      -- from 3 characters on, names that start with what was typed come first; browsing a filter, by surname
      ORDER BY ${hasText && loose ? `(strpos(public.person_search_key(p.name, p.first_name, p.last_name), public.search_norm($1)) = 1) DESC,` : ''} ${hasText ? '' : `public.search_norm(coalesce(nullif(p.last_name, ''), p.name)),`} p.name ASC, p.person_id
      LIMIT 20 OFFSET ${pAdd(listPeople ? offset : 0)}::int
    `, pParams) : Promise.resolve({ rows: [] as any[] });

    const [filmsRes, peopleRes] = await Promise.all([filmsPromise, peoplePromise]);
    const strip = (rows: any[]) => rows.map(({ total: _total, ...r }) => r);
    const films = strip(filmsRes.rows);

    // Few 2012–2014 films have grades, so the others show their rank in the year instead
    const rankYears = [...new Set<number>(films.filter(f => !f.grade && f.year >= 2012 && f.year <= 2014).map(f => f.year))];
    if (rankYears.length) {
      const { getYearRanks } = await import('@/lib/year-rank');
      const ranks = new Map(await Promise.all(rankYears.map(async y => [y, await getYearRanks(y)] as const)));
      for (const f of films) if (!f.grade) f.rank = ranks.get(f.year)?.get(f.id)?.rank ?? null;
    }

    return NextResponse.json({
      films,
      people: strip(peopleRes.rows),
      filmTotal: filmsRes.rows[0]?.total ?? 0,
      peopleTotal: peopleRes.rows[0]?.total ?? 0,
    });
  } catch (error) {
    console.error('Search API Error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
