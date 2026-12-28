import React from "react";
import { categoryLabel } from "@/lib/category-label";
import { byLead, bySurname } from "@/lib/nominee-order";
import { notFound } from "next/navigation";
import { Trophy, Film, Clapperboard, Award, Music, Scissors, Sparkles, PenTool, Palette, Globe, FileText, Wand2, Brush, Camera, Volume2, FileVideoCamera, UserStar, Users, BookOpen, Theater, Shirt, MirrorRound, Piano, MicVocal, Headphones, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { queryCached as query } from "@/lib/db";
import { getFilmHead, pageId } from "@/lib/page-heads";
import {
  CATEGORY_ICON_MAPPING,
  CATEGORY_GROUPS_MAPPING,
  formatNamesList,
  getFilmIdsForStaticBuild,
  getExternalAwardsForYears,
  computeBadgesFromBatch,
  buildAwardContextsFromBatch,
  getRPCategoryMappings,
  getReverseCanonicalMap,
  OtherAwards,
  AwardPopoverContext,
  AwardPopoverNominee,
} from "@/lib/awards";
import { ExpandableGuildNominees } from "@/components/expandable-guild-nominees";
import { OtherAwardsRow, LinkedNamesList } from "@/components/award-icons";
import { FilmAwardsBrowser } from "@/components/film-awards-browser";
import Link from "@/components/site-link";
import { BackButton } from "@/components/back-button";
import { FilmCommunity } from "@/components/community/FilmCommunity";
import { RichReviewSection } from "@/components/film/RichReviewSection";
import { ReviewDisclosure, ReviewToggle } from "@/components/film/ReviewDisclosure";
import { ReviewInitial } from "@/components/film/ReviewInitial";
import { Ticket, TicketLabel, TicketRows, SectionHeading, pillClass, StubContent, GradeLine, GradeStamp, GradeStampWide } from "@/components/admit-one/ticket";
import { formatReview } from "@/lib/review-format";
import { cleanSources } from "@/lib/review-sources";
import { ReviewReferences } from "@/components/film/ReviewReferences";
import { getUndividedScreenplayCanonicals, getScreenplaySources, screenplayBucket, NEUTRAL_SCREENPLAY } from "@/lib/screenplay-source";
import { displayYears, foldSiblings } from "@/lib/award-merge";
import { filmsData as filmsRawData } from "@/lib/films-data";
import { isRankOnlyYear, getYearRanks } from "@/lib/year-rank";
import { HexIcon } from "@/components/admit-one/hex-icon";
import { ConsideringBanner } from "@/components/ConsideringBanner";
import { RankLine } from "@/components/year/YearHeaderExtras";
import { OTHER_NAMES } from "@/lib/person-lookup";

type Props = {
  params: Promise<{ id: string }>;
};

const CATEGORY_GROUPS = [
  { id: "film", label: "Film", icons: ["film", "filevideo", "globe", "wand", "brush", "file"] },
  { id: "directing", label: "Directing & Editing", icons: ["clapperboard", "scissors"] },
  { id: "acting", label: "Acting", icons: ["userstar", "user", "users"] },
  { id: "writing", label: "Writing", icons: ["pentool", "bookopen"] },
  { id: "visual", label: "Visual", icons: ["camera", "theater", "shirt", "mirror", "sparkles"] },
  { id: "sound", label: "Sound & Music", icons: ["piano", "micvocal", "headphones", "sliders"] },
];

// The shared mapping leaves out the shorts; without them a short's awards had no card here
const GROUP_OF: Record<string, string> = { ...CATEGORY_GROUPS_MAPPING, "Live-Action Short": "film", "Animated Short": "film", "Documentary Short": "film" };

function getCategoryIcon(iconName: string) {
  const icons: Record<string, React.ElementType> = {
    trophy: Trophy, clapperboard: Clapperboard, user: Award, camera: Camera,
    music: Music, scissors: Scissors, sparkles: Sparkles, pen: PenTool,
    palette: Palette, globe: Globe, file: FileText, wand: Wand2, brush: Brush, volume: Volume2,
    film: Film, filevideo: FileVideoCamera, userstar: UserStar, users: Users, pentool: PenTool,
    bookopen: BookOpen, theater: Theater, shirt: Shirt, mirror: MirrorRound,
    piano: Piano, micvocal: MicVocal, headphones: Headphones, sliders: SlidersHorizontal,
  };
  return icons[iconName] || Award;
}

function formatCredits(
  directors: { id: number; name: string }[],
  writers: { id: number; name: string }[]
): { label: string; people: { id: number; name: string }[] }[] {
  if (directors.length === 0 && writers.length === 0) return [];

  const directorIds = directors.map(d => d.id).sort().join(',');
  const writerIds = writers.map(w => w.id).sort().join(',');

  if (directors.length === 0) return [{ label: "Written by", people: writers }];
  if (writers.length === 0) return [{ label: "Directed by", people: directors }];
  if (directorIds === writerIds) return [{ label: "Written & Directed by", people: directors }];
  return [
    { label: "Directed by", people: directors },
    { label: "Written by", people: writers },
  ];
}

// Rebuilt at most weekly. Admin saves refresh the affected pages straight away (lib/refresh-site.ts), so
// this only limits how often crawlers can make a page re-read the database; daily was ~150k rebuilds a month.
export const revalidate = 604800;

// Only Rich's films are pre-built at deploy time (see getFilmIdsForStaticBuild); the rest build on first visit.
export async function generateStaticParams() {
  const ids = await getFilmIdsForStaticBuild();
  return ids.map(id => ({ id: String(id) }));
}

/** Films a member's import added aren't offered to search engines until they're verified (given a Wikipedia link). */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const film = await getFilmHead((await props.params).id);
  if (!film) return {};
  const name = film.year ? `${film.title} (${film.year})` : film.title;
  const richs = film.graded && film.reviewed ? "Rich’s grade and review of" : film.graded ? "Rich’s grade for" : null;
  return {
    title: `${name} · Rich Picks`,
    description: richs ? `${richs} ${name}, beside its record at the major film awards.` : `${name} at the major film awards: every nomination and win.`,
    ...(film.unverified && { robots: { index: false, follow: true } }),
  };
}

export default async function FilmPage(props: Props) {
  const params = await props.params;
  const filmId = pageId(params.id);
  if (!filmId) return notFound();

  const [filmRes, nomRes, crewRes, reviewRes, reverseMap, undividedScreenplay, screenplaySources] = await Promise.all([
    query(`
    SELECT 
      f.film_id as id, 
      f.title, 
      f.release_year,
      f.budget,
      f.box_office,
      f.original_language,
      f.country,
      f.original_title,
      (SELECT ft.title FROM film_titles ft WHERE ft.film_id = f.film_id AND ft.kind = 'original' ORDER BY ft.film_title_id LIMIT 1) AS original_romanized,
      (
        SELECT json_agg(json_build_object('id', dp.person_id, 'name', dp.name))
        FROM nominations dn
        JOIN nomination_people dnp ON dn.nomination_id = dnp.nomination_id
        JOIN categories dc ON dn.category_id = dc.category_id
        JOIN people dp ON dnp.person_id = dp.person_id
        JOIN ceremonies dce ON dn.ceremony_id = dce.ceremony_id
        JOIN awards da ON dce.award_id = da.award_id
        JOIN organizations dorg ON da.organization_id = dorg.organization_id
        WHERE dn.film_id = f.film_id 
          AND dc.name IN ('Directing', 'Director', 'Best Director')
          AND dorg.short_name = 'Rich Picks'
      ) as directors,
      (
        SELECT json_agg(json_build_object('id', wp.person_id, 'name', wp.name))
        FROM nominations wn
        JOIN nomination_people wnp ON wn.nomination_id = wnp.nomination_id
        JOIN categories wc ON wn.category_id = wc.category_id
        JOIN people wp ON wnp.person_id = wp.person_id
        JOIN ceremonies wce ON wn.ceremony_id = wce.ceremony_id
        JOIN awards wa ON wce.award_id = wa.award_id
        JOIN organizations worg ON wa.organization_id = worg.organization_id
        WHERE wn.film_id = f.film_id 
          AND wc.name IN ('Screenplay (Original)', 'Screenplay (Adapted)', 'Writing')
          AND worg.short_name = 'Rich Picks'
      ) as writers
    FROM films f
    WHERE f.film_id = $1
  `, [filmId]),
    query(`
    SELECT 
      n.nomination_id,
      c.year,
      n.win,
      cat.name as category_name,
      o.short_name as org_name,
      np.person_id,
      p.name as person_name,
      p.is_inverted_name, p.last_name,
      r.role_name as character_role,
      ccm.canonical_category_id as cat_canonical_id,
      (SELECT title FROM songs cs JOIN nomination_songs ns ON cs.song_id=ns.song_id WHERE ns.nomination_id = n.nomination_id LIMIT 1) as song_title,
      (
        SELECT json_build_object(
          'film_id', wf.film_id,
          'film_title', wf.title,
          'people', COALESCE((
            SELECT json_agg(json_build_object('id', wp.person_id, 'name', wp.name))
            FROM nomination_people wnp
            JOIN people wp ON wnp.person_id = wp.person_id
            WHERE wnp.nomination_id = wn.nomination_id
          ), '[]'::json)
        )
        FROM nominations wn
        JOIN films wf ON wn.film_id = wf.film_id
        WHERE wn.category_id = cat.category_id 
          AND wn.ceremony_id = n.ceremony_id 
          AND wn.win = true
        LIMIT 1
      ) as actual_winner
    FROM nominations n
    JOIN ceremonies c USING (ceremony_id)
    JOIN categories cat USING (category_id)
    JOIN awards a ON c.award_id = a.award_id
    JOIN organizations o ON a.organization_id = o.organization_id
    LEFT JOIN nomination_people np USING (nomination_id)
    LEFT JOIN people p ON np.person_id = p.person_id
    LEFT JOIN roles r ON np.role_id = r.role_id
    LEFT JOIN category_canonical_map ccm ON ccm.category_id = cat.category_id
    WHERE n.film_id = $1
    ORDER BY c.year DESC, (o.short_name = 'Rich Picks') DESC, n.win DESC, o.short_name ASC
  `, [filmId]),
    query(`SELECT person_id, crew_role FROM film_crew WHERE film_id = $1`, [filmId]),
    query(`SELECT grade, review_text, pull_quote, sources FROM reviews WHERE film_id = $1`, [filmId]),
    getReverseCanonicalMap(),
    getUndividedScreenplayCanonicals(),
    getScreenplaySources([filmId]),
  ]);

  if (filmRes.rowCount === 0) return notFound();
  const film = filmRes.rows[0];

  // DB reviews table is the authoritative grade source; films.json is fallback for legacy data
  const dbGrade = reviewRes.rows[0]?.grade || "";
  const reviewText: string = (reviewRes.rows[0]?.review_text || "").trim();
  const reviewSources = cleanSources(reviewRes.rows[0]?.sources);
  const reviewSegments = reviewText ? (await formatReview(reviewText, { filmTitle: filmRes.rows[0]?.title ?? "", sources: reviewSources })).segments : [];
  // Illuminated initial: the review's first letter moves out of the text onto a ticket stub
  let reviewInitial: string | null = null;
  const firstSeg = reviewSegments.find(seg => seg.text.trim());
  if (firstSeg) {
    // an opening quotation mark before the letter is dropped, as is usual with a decorated initial
    const m = firstSeg.text.match(/^(\s*[“‘]?)(\p{L})/u);
    if (m) {
      reviewInitial = m[2].toUpperCase();
      firstSeg.text = firstSeg.text.slice(m[0].length);
    }
  }

  const jsonFilm = (filmsRawData as any[]).find((f: any) => parseInt(f.year, 10) === film.release_year && f.title === film.title);
  const grade: string = dbGrade || jsonFilm?.grade || "";
  const overview: string = jsonFilm?.overview || "";
  // where the film stands in its year; tied films share a number
  const ranking = film.release_year && (grade || isRankOnlyYear(film.release_year)) ? (await getYearRanks(film.release_year)).get(filmId) ?? null : null;
  const topTenRank = grade && ranking && ranking.rank <= 10 ? ranking.rank : null;

  // Few 2012–2014 films have grades: an ungraded one's ticket shows the film's rank in its year instead
  const yearRank = !grade ? ranking : null;

  const rawAllNominations = nomRes.rows;
  const personRoleInferenceMap = new Map<number, Set<string>>();
  for (const c of crewRes.rows) {
     if (!personRoleInferenceMap.has(c.person_id)) {
        personRoleInferenceMap.set(c.person_id, new Set<string>());
     }
     personRoleInferenceMap.get(c.person_id)!.add(c.crew_role);
  }

  for (const r of rawAllNominations) {
     if (r.person_id && r.character_role && (r.category_name.toLowerCase().includes('actor') || r.category_name.toLowerCase().includes('actress'))) {
        if (!personRoleInferenceMap.has(r.person_id)) {
           personRoleInferenceMap.set(r.person_id, new Set<string>());
        }
        personRoleInferenceMap.get(r.person_id)!.add(r.character_role);
     }
  }

  const ALL_RP_CATEGORIES = Object.keys(GROUP_OF);
  const nominationsMap = new Map();

  // Where Rich gave a separate short documentary award, the other bodies' joins his entry
  const shortDoc = rawAllNominations.some((r: any) => r.org_name === 'Rich Picks' && r.category_name === 'Documentary Short');
  const shortDocAwards = shortDoc ? await getRPCategoryMappings('Documentary Short') : null;

  const canonicalNameOf = (r: any): string => {
    if (shortDocAwards?.has(r.cat_canonical_id)) return 'Documentary Short';
    let canonicalName = r.category_name;
    const org = (r.org_name || "").toUpperCase();

    if (org === 'ACE') canonicalName = "Editing";
    else if (org === 'ADG') canonicalName = "Art Direction";
    else if (org === 'ASC') canonicalName = "Cinematography";
    else if (org === 'CDG') canonicalName = "Costuming";
    else if (org === 'DGA') canonicalName = "Directing";
    else if (org === 'MUAH') canonicalName = "Make-Up & Hairstyling";
    else if (org === 'CAS') canonicalName = "Sound Mixing";
    else if (org === 'MPSE') canonicalName = "Sound Editing";
    else if (org === 'SCL') canonicalName = reverseMap.get(r.cat_canonical_id) ?? "Original Score";  // it honors songs too
    else if (org === 'VES') canonicalName = "Effects";
    // Undivided screenplay awards (Globes, early BAFTA/NBR/Spirit) go under Original or Adapted only
    // when the film's screenplay is known to be one or the other; otherwise a neutral "Screenplay" row.
    else if (r.cat_canonical_id && undividedScreenplay.has(Number(r.cat_canonical_id))) {
      canonicalName = screenplayBucket(screenplaySources.get(filmId));
    }
    else if (r.cat_canonical_id && reverseMap.has(r.cat_canonical_id)) {
      canonicalName = reverseMap.get(r.cat_canonical_id)!;
    } else {
      canonicalName = ALL_RP_CATEGORIES.find(rpCat => rpCat === r.category_name) || r.category_name;
    }
    return canonicalName;
  };
  const shownYear = displayYears(rawAllNominations as any[], canonicalNameOf);

  for (const r of rawAllNominations) {
    const isRichPick = r.org_name === 'Rich Picks';
    const canonicalName = canonicalNameOf(r);
    const year = shownYear.get(r)!;
    const isActing = canonicalName.toLowerCase().includes('actor') ||
                     canonicalName.toLowerCase().includes('actress') ||
                     canonicalName.toLowerCase().includes('performance');

    const personIdsKey = isActing ? [r.person_id].filter(Boolean).sort().join(',') : "";
    const entryKey = `${canonicalName}-${year}-${personIdsKey}-${r.song_title || ''}`;

    if (!nominationsMap.has(entryKey)) {
      nominationsMap.set(entryKey, {
        ...r,
        year,
        category_name: canonicalName,
        hasRichPick: false,
        allNominationIds: [],
        contributingOrgs: [],
        people: []
      });
    }

    const entry = nominationsMap.get(entryKey);

    if (year !== r.year) entry.lateGrammy = true;
    if (!entry.allNominationIds.includes(r.nomination_id)) {
      entry.allNominationIds.push(r.nomination_id);
    }
    if (!entry.contributingOrgs.includes(r.org_name)) {
      entry.contributingOrgs.push(r.org_name);
    }

    if (isRichPick) {
      entry.hasRichPick = true;
      entry.win = r.win;
      entry.actual_winner = r.actual_winner;
      entry.category_name = r.category_name;
      entry.nomination_id = r.nomination_id;
    }

    const isStudio = r.person_name &&
      /\b(pictures|animation|studios?|productions?|entertainment|films?|company|inc\.|llc|corp)\b/i.test(r.person_name);

    if (r.person_id && !isStudio) {
      let rolesToApply = isActing ? [r.character_role] : (r.character_role ? [r.character_role] : []);
      
      if (!isActing && rolesToApply.length === 0 && personRoleInferenceMap.has(r.person_id)) {
         rolesToApply = Array.from(personRoleInferenceMap.get(r.person_id)!);
      }
      
      if (rolesToApply.length === 0) {
         rolesToApply = [null];
      }

      for (const role of rolesToApply) {
        // One entry per person and role. A row without a character role (e.g. an
        // Oscar nomination) joins the same person's entry from a row that has one
        // (e.g. BAFTA "as Leonie Delt"), so the person isn't listed twice.
        let personObj = entry.people.find((p: any) => p.id === r.person_id && p.role === role)
          ?? entry.people.find((p: any) => p.id === r.person_id && (role == null || p.role == null));
        if (personObj && personObj.role == null && role != null) personObj.role = role;
        if (!personObj) {
          personObj = { id: r.person_id, name: r.person_name, lastName: r.last_name, is_inverted: r.is_inverted_name, role: role, sources: [] };
          entry.people.push(personObj);
        }
        
        if (r.org_name && r.category_name) {
           const srcStr = `${r.org_name}: ${r.category_name}`;
           if (!personObj.sources.includes(srcStr)) personObj.sources.push(srcStr);
        }
      }
    }
  }


  // Rich's considerations for years whose Rich Picks nominations aren't set yet — shown in
  // Award History until the nominations replace them.
  const considRes = await query(`
    SELECT c.consideration_id, c.year, coalesce(o.name, d.name) AS detail, c.character, cat.name AS category_name,
           coalesce(x.person_id, o.person_id) AS person_id, x.last_name
    FROM considerations c
    JOIN categories cat USING (category_id)
    -- a detail can list several people ("A, B"), split like the year page does
    LEFT JOIN LATERAL unnest(string_to_array(c.detail, ', ')) AS d(name) ON true
    LEFT JOIN LATERAL (SELECT p.person_id, p.last_name FROM people p WHERE p.name = d.name ORDER BY p.person_id LIMIT 1) x ON true
    -- else by a nickname, or a name without its nickname, shown by the person's full name
    LEFT JOIN LATERAL (SELECT n.person_id, n.name FROM (${OTHER_NAMES}) n WHERE x.person_id IS NULL AND n.lname = lower(d.name) ORDER BY n.person_id LIMIT 1) o ON true
    WHERE c.film_id = $1
      AND NOT EXISTS (
        SELECT 1 FROM nominations n
        JOIN ceremonies ce USING (ceremony_id)
        JOIN awards a ON ce.award_id = a.award_id
        JOIN organizations o ON a.organization_id = o.organization_id
        WHERE o.short_name = 'Rich Picks' AND ce.year = c.year
      )
    ORDER BY c.consideration_id
  `, [filmId]);

  const sameCategory = (a: string, b: string) =>
    a === b || (['Editing', 'Film Editing'].includes(a) && ['Editing', 'Film Editing'].includes(b));
  const normName = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  for (const c of considRes.rows) {
    const isActing = /actor|actress|performance/i.test(c.category_name);
    // character: the character's name for acting, the job elsewhere (e.g. Art Direction's Set decorator)
    const person = c.detail ? { id: c.person_id ?? undefined, name: c.detail, lastName: c.last_name ?? undefined, role: c.character || null, sources: ['Rich Picks: considering'] } : null;
    const existing = Array.from(nominationsMap.values()).find((e: any) =>
      e.year === c.year && sameCategory(e.category_name, c.category_name) &&
      (!isActing || !person || e.people.some((p: any) => (person.id && p.id === person.id) || normName(p.name) === normName(person.name)))
    );
    if (existing) {
      existing.considered = true;
      if (person && !isActing && !existing.people.some((p: any) => normName(p.name) === normName(person.name))) existing.people.push(person);
      continue;
    }
    // Non-acting categories gather all considered people into one entry
    const key = isActing ? `consid-${c.consideration_id}-${c.detail ?? ''}` : `consid-${c.category_name}-${c.year}`;
    if (!nominationsMap.has(key)) {
      nominationsMap.set(key, {
        nomination_id: key, year: c.year, win: false, category_name: c.category_name,
        org_name: 'Rich Picks', hasRichPick: false, considered: true,
        allNominationIds: [], contributingOrgs: [], people: [],
      });
    }
    if (person) nominationsMap.get(key).people.push(person);
  }

  foldSiblings(nominationsMap);
  const nominations = Array.from(nominationsMap.values());
  for (const n of nominations as any[]) n.people.sort(bySurname);
  const considerationYears = [...new Set(nominations.filter((n: any) => n.considered && !n.hasRichPick).map((n: any) => n.year as number))].sort((a, b) => b - a);
  const totalNoms = nominations.filter(n => n.hasRichPick).length;
  const totalWins = nominations.filter(n => n.hasRichPick && n.win).length;

  const groupedNoms = CATEGORY_GROUPS.map(group => {
    const noms = nominations.filter(n => (GROUP_OF[n.category_name] ?? (n.category_name === NEUTRAL_SCREENPLAY ? 'writing' : undefined)) === group.id);
    return { ...group, noms };
  }).filter(g => g.noms.length > 0);

  const distinctCatNames = [...new Set(nominations.map((n: any) => n.category_name as string).filter((n: string) => ALL_RP_CATEGORIES.includes(n)))];
  // Load other orgs' awards for every year this film was honored (not just its release year),
  // so e.g. a 1955 BAFTA for a film released in the U.S. in 1956 finds its own year's rows.
  const honoredYears = [...new Set<number>([film.release_year, ...rawAllNominations.map((r: any) => r.year)].filter((y): y is number => y != null))];
  const [externalBatchAll, catMappingEntries] = await Promise.all([
    getExternalAwardsForYears(honoredYears),
    Promise.all(distinctCatNames.map(async name => [name, await getRPCategoryMappings(name)] as const)),
  ]);
  const catMappings = new Map<string, Map<number, 'exact' | 'slant'>>(catMappingEntries);

  const badgeMap = new Map();
  for (const n of nominations) {
    const peopleIds = n.people.map((p: any) => p.id).filter(Boolean);
    const peopleNames: string[] = [];
    for (const p of n.people) {
      peopleNames.push(p.name);
      if (p.is_inverted) {
        const parts = p.name.split(' ');
        if (parts.length > 1) {
          peopleNames.push(`${parts.slice(1).join(' ')} ${parts[0]}`);
        }
      }
    }
    // The neutral "Screenplay" row matches only the undivided screenplay awards themselves
    const rpMappings = catMappings.get(n.category_name)
      ?? (n.category_name === NEUTRAL_SCREENPLAY ? new Map([...undividedScreenplay].map(id => [id, 'exact' as const])) : new Map());
    // Each card only sees its own year's awards; otherwise a 1956 Oscar nomination would
    // stamp an Oscar chip on the same person's 1955 BAFTA card.
    const externalBatch = externalBatchAll.filter(row => row.year === n.year || (n.lateGrammy && row.short_name === 'Grammy' && row.year === n.year + 1));
    const badges = computeBadgesFromBatch(externalBatch, [film.id], peopleIds, n.category_name, rpMappings, n.song_title, peopleNames, n.year);
    const awardContexts = buildAwardContextsFromBatch(externalBatch, n.category_name, rpMappings, n.year);

    for (const orgName of (n.contributingOrgs || [])) {
      const guildKey = (
        orgName === 'ACE' ? 'ace' :
        orgName === 'ADG' ? 'adg' :
        orgName === 'ASC' ? 'asc' :
        orgName === 'CDG' ? 'cdg' :
        orgName === 'MUAH' ? 'muah' :
        orgName === 'CAS' ? 'cas' :
        orgName === 'MPSE' ? 'mpse' :
        orgName === 'VES' ? 'ves' :
        orgName === 'SCL' ? 'scl' : null
      ) as keyof OtherAwards | null;
      if (guildKey && !(badges as any)[guildKey]) {
        const guildRow = externalBatch.find(row => row.short_name === orgName && row.film_id === film.id);
        if (guildRow) {
          (badges as any)[guildKey] = guildRow.win ? 'won' : 'nominated';
        }
      }
    }

    badgeMap.set(n.nomination_id, { badges, awardContexts, peopleIds });
  }

  // Counted straight from this film's own nominations (one per nomination, any year),
  // not from card badges, so nothing is double-counted or missed.
  const ceremonyStats = {
    oscar: { w: 0, n: 0 },
    globe: { w: 0, n: 0 },
    sag: { w: 0, n: 0 },
    dga: { w: 0, n: 0 },
    bafta: { w: 0, n: 0 },
    spirit: { w: 0, n: 0 },
    nbr: { w: 0, n: 0 },
  };
  const STAT_ORGS: Record<string, keyof typeof ceremonyStats> = {
    Oscars: 'oscar', Globes: 'globe', SAG: 'sag', DGA: 'dga', BAFTA: 'bafta', Spirit: 'spirit', NBR: 'nbr',
  };
  const countedNominations = new Set<number>();
  let externalWins = 0;
  for (const r of rawAllNominations) {
    const key = STAT_ORGS[r.org_name];
    if (!key || countedNominations.has(r.nomination_id)) continue;
    countedNominations.add(r.nomination_id);
    ceremonyStats[key].n += 1;
    if (r.win) {
      ceremonyStats[key].w += 1;
      if (key !== 'nbr') externalWins++;
    }
  }

  // Build RP popover contexts for the R hex badge on each nomination card.
  const rpNominations = nominations.filter((n: any) => n.hasRichPick);
  const rpContextMap = new Map<string, AwardPopoverContext>();
  if (rpNominations.length > 0) {
    const rpCatNames = [...new Set(rpNominations.map((n: any) => n.category_name as string))];
    const rpYears = [...new Set(rpNominations.map((n: any) => n.year as number))];

    const rpNomineesRes = await query(`
      SELECT
        c.year,
        cat.name AS category_name,
        f.film_id,
        f.title AS film_title,
        n.win,
        np.person_id,
        p.name AS person_name, p.last_name
      FROM nominations n
      JOIN ceremonies c USING (ceremony_id)
      JOIN categories cat USING (category_id)
      JOIN awards a ON c.award_id = a.award_id
      JOIN organizations o ON a.organization_id = o.organization_id
      JOIN films f USING (film_id)
      LEFT JOIN nomination_people np USING (nomination_id)
      LEFT JOIN people p ON np.person_id = p.person_id
      WHERE o.short_name = 'Rich Picks'
        AND cat.name = ANY($1)
        AND c.year = ANY($2)
      ORDER BY c.year, n.win DESC, f.title
    `, [rpCatNames, rpYears]);

    type RPEntry = { film_id: number; film_title: string; win: boolean; people: Map<number, { id: number; name: string; lastName?: string }> };
    const rpByCatYear = new Map<string, Map<string, RPEntry>>();

    for (const row of rpNomineesRes.rows) {
      const ctxKey = `${row.category_name}||${row.year}`;
      if (!rpByCatYear.has(ctxKey)) rpByCatYear.set(ctxKey, new Map());
      const nomMap = rpByCatYear.get(ctxKey)!;
      const nomKey = String(row.film_id);
      if (!nomMap.has(nomKey)) {
        nomMap.set(nomKey, { film_id: row.film_id, film_title: row.film_title, win: false, people: new Map() });
      }
      const entry = nomMap.get(nomKey)!;
      if (row.win) entry.win = true;
      if (row.person_id && row.person_name) entry.people.set(row.person_id, { id: row.person_id, name: row.person_name, lastName: row.last_name });
    }

    for (const [ctxKey, nomMap] of rpByCatYear) {
      const catName = ctxKey.split('||')[0];
      const isActingCat = catName.toLowerCase().includes('actor') || catName.toLowerCase().includes('actress');

      // the winner first, then by what each line leads with: the actor, or elsewhere the film
      const nominees: AwardPopoverNominee[] = Array.from(nomMap.values())
        .map(entry => ({ ...entry, people: [...entry.people.values()].sort(bySurname) }))
        .sort((a, b) => {
          const lead = (e: typeof a) => ({ title: isActingCat ? undefined : e.film_title, people: e.people, film: e.film_title });
          return Number(b.win) - Number(a.win) || byLead(lead(a), lead(b));
        })
        .map(entry => ({
          film: entry.film_title,
          filmId: entry.film_id,
          displayName: isActingCat && entry.people.length > 0 ? entry.people.map(p => p.name).join(', ') : entry.film_title,
          personIds: entry.people.map(p => p.id),
          isWinner: entry.win,
        }));

      rpContextMap.set(ctxKey, {
        orgDisplayName: 'Rich Picks',
        sections: [{ categoryName: categoryLabel(catName, ctxKey.split('||')[1]), nominees }],
      });
    }
  }

  groupedNoms.forEach(group => {
    group.noms.forEach((nom: any) => {
      const entry = badgeMap.get(nom.nomination_id) || {};
      nom.badges = Object.assign({}, entry.badges || {});
      nom.awardContexts = entry.awardContexts || {};
      nom.currentFilm = film.title;
      nom.peopleIds = entry.peopleIds || [];
      nom.rpContext = rpContextMap.get(`${nom.category_name}||${nom.year}`) ?? null;
      // No category page exists for the neutral row
      nom.unlinkedCategory = nom.category_name === NEUTRAL_SCREENPLAY;
    });
  });

  const hasExternalNoms = Object.values(ceremonyStats).some(c => c.n > 0);
  const hasGlance = totalNoms > 0 || hasExternalNoms;

  // Dir. / Wri. come from Rich Picks' Directing and Screenplay nominations; a film without them
  // falls back to its crew list (Wikipedia credits), so every ticket names its makers like the card.
  if (!film.directors?.length || !film.writers?.length) {
    const crewNames = await query(
      `SELECT fc.crew_role, p.person_id AS id, p.name FROM film_crew fc JOIN people p USING (person_id)
       WHERE fc.film_id = $1 AND fc.crew_role IN ('Director', 'Writer') ORDER BY fc.crew_role, p.person_id`, [filmId]);
    const pick = (role: string) => crewNames.rows.filter((r: any) => r.crew_role === role).map((r: any) => ({ id: r.id as number, name: r.name as string }));
    if (!film.directors?.length) film.directors = pick('Director');
    if (!film.writers?.length) film.writers = pick('Writer');
  }

  // Ticket rows, as on the card: Dir. / Wri., then the film's place and money
  const CREDIT_LABEL: Record<string, string> = { "Directed by": "Dir.", "Written by": "Wri.", "Written & Directed by": "Dir. & Wri." };
  const ticketRows: { label: string; value: React.ReactNode }[] = formatCredits(film.directors || [], film.writers || [])
    .map(({ label, people }) => ({ label: CREDIT_LABEL[label] ?? label, value: <LinkedNamesList people={people} className="touch-target hover:underline underline-offset-2" /> }));
  if (topTenRank) ticketRows.push({ label: "Rank", value: <Link href={`/year/${film.release_year}`} className="touch-target hover:underline underline-offset-2">No. {topTenRank} of {film.release_year}</Link> });
  if (film.budget) ticketRows.push({ label: "Budget", value: film.budget });
  if (film.box_office) ticketRows.push({ label: "Box off.", value: film.box_office });

  const CEREMONY_LABELS: Record<string, string> = { oscar: "Oscars", globe: "Golden Globes", sag: "SAG Awards", dga: "DGA Awards", bafta: "BAFTAs", spirit: "Spirit Awards", nbr: "National Board of Review" };

  return (
    <ReviewDisclosure>
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-5 pt-6 pb-20 md:gap-20 md:px-8 md:pt-10">
      <div className="flex flex-col gap-4">
        <BackButton
          className="w-fit p-2 -ml-2 text-muted-foreground hover:text-foreground transition-colors rounded-full"
          iconClassName="w-5 h-5"
        />

        {/* The film as a ticket: the same card the review is shared as */}
        <Ticket sideFrom="lg"
          className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700"
          stub={
            yearRank ? (
            <StubContent label="Rank in year" line={<RankLine rank={yearRank} className="text-6xl md:text-8xl" />}
              mark={<RankLine rank={yearRank} className="text-[10rem]" />}>
              <Link href={`/year/${film.release_year}`} className={pillClass(true)}>of {yearRank.of} films · {film.release_year}</Link>
              {reviewText && <ReviewToggle />}
            </StubContent>
            ) : (
            <StubContent label="Grade" line={grade ? <GradeStampWide grade={grade} seed={film.id} className="text-6xl md:text-8xl" /> : <GradeLine grade={grade} className="text-6xl md:text-8xl" />}
              mark={grade ? <GradeStamp grade={grade} seed={film.id} className="-mx-6" /> : <GradeLine grade={grade} className="text-[10rem]" />}>
              {reviewText ? (
                <ReviewToggle />
              ) : (
                <TicketLabel>{grade ? "Rich Picks grade" : "Not yet graded"}</TicketLabel>
              )}
            </StubContent>
            )
          }
        >
          <div className="flex items-center justify-between gap-4">
            <TicketLabel as="span">Admit one</TicketLabel>
            {film.release_year && (
              <Link href={`/year/${film.release_year}`} className="touch-target text-xs uppercase tracking-ticket text-ink-muted hover:text-ink">
                {film.release_year}
              </Link>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-6xl font-black uppercase leading-[0.85] text-balance break-words md:text-8xl">
              {film.title}
            </h1>
            {film.original_title && film.original_title !== film.title && (
              <p className="text-base text-ink-muted">
                {/* bdi keeps right-to-left titles (Arabic, Hebrew, Persian) from reordering the line */}
                <bdi>{film.original_title}</bdi>
                {film.original_romanized && film.original_romanized !== film.title && (
                  <span className="italic"> · {film.original_romanized}</span>
                )}
              </p>
            )}
          </div>
          <TicketRows rows={ticketRows} />
          {overview && <p className="max-w-prose text-sm leading-relaxed text-pretty">{overview}</p>}
        </Ticket>
      </div>

      <RichReviewSection filmId={filmId} rawText={reviewText} pullQuote={reviewRes.rows[0]?.pull_quote ?? ""} sources={reviewSources}>
        <p className="font-review text-[19px] leading-[1.75] text-foreground/90 whitespace-pre-line text-pretty">
          {reviewInitial && <ReviewInitial letter={reviewInitial} />}
          {reviewSegments.map((seg, i) => {
            const inner = seg.italic ? <em>{seg.text}</em> : seg.text;
            return seg.href
              ? <Link key={i} href={seg.href} className="text-foreground underline decoration-primary/50 decoration-1 underline-offset-[3px] hover:decoration-primary hover:text-primary transition-colors">{inner}</Link>
              : <React.Fragment key={i}>{inner}</React.Fragment>;
          })}
        </p>
        <ReviewReferences sources={reviewSources} />
      </RichReviewSection>

      <section aria-labelledby="award-history" className="flex flex-col gap-8">
        <SectionHeading kicker="The record" title="Award history" id="award-history" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_280px] lg:gap-10">
          <div className="min-w-0">
            {considerationYears.map(cy => (
              <ConsideringBanner key={cy} title="Under Consideration" className="mb-6">
                Rich Picks nominations for {cy} have not been announced yet. The categories below show where Rich is currently tracking this film as a consideration.
                {" "}<Link href="/picks">Make your own community picks →</Link>
              </ConsideringBanner>
            ))}
            <FilmAwardsBrowser groupedNoms={groupedNoms} />
          </div>

          {hasGlance && (
            <aside aria-label="At a glance" className="stock relative h-fit rounded-2xl p-5">
              <TicketLabel className="mb-3">At a glance</TicketLabel>
              <TicketRows rows={[
                ...(totalNoms > 0 ? [{ label: "Rich Picks", value: <span><span className="font-display text-2xl font-black">{totalWins}</span> {totalWins === 1 ? "win" : "wins"} of {totalNoms} {totalNoms === 1 ? "category" : "categories"}</span> }] : []),
                ...(hasExternalNoms ? [{ label: "Elsewhere", value: <span><span className="font-display text-2xl font-black">{externalWins}</span> {externalWins === 1 ? "win" : "wins"} <span className="block text-xs text-ink-muted">Oscar / Globe / SAG / DGA / BAFTA</span></span> }] : []),
              ]} />
              {hasExternalNoms && (
                <div className="mt-5">
                  <TicketLabel className="mb-1">By ceremony</TicketLabel>
                  <ul className="flex flex-col text-xs">
                    {Object.entries(ceremonyStats).map(([key, stats]) => {
                      if (stats.n === 0) return null;
                      return (
                        <li key={key} className="flex items-center justify-between gap-3 border-b-2 border-dotted border-perforation py-1.5 last:border-0">
                          <span className="text-ink-muted">{CEREMONY_LABELS[key]}</span>
                          <span className="font-medium whitespace-nowrap">
                            {/* wins out of all nominations, e.g. 3W / 10N */}
                            {stats.w > 0 && <><span>{stats.w}W</span><span className="mx-1 text-ink-muted">/</span></>}
                            <span className="text-ink-muted">{stats.n}N</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </aside>
          )}
        </div>
      </section>

      <FilmCommunity filmId={filmId} richGrade={grade || null} filmTitle={film.title} />
    </div>
    </ReviewDisclosure>
  );
}
