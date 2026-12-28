import React from "react";
import { categoryLabel, pageCategory } from "@/lib/category-label";
import { byLead, bySurname } from "@/lib/nominee-order";
import { displayYears, foldSiblings } from "@/lib/award-merge";
import { getUndividedScreenplayCanonicals, getScreenplaySources, screenplayBucket, NEUTRAL_SCREENPLAY } from "@/lib/screenplay-source";
import { notFound } from "next/navigation";
import Image from "next/image";
import {
  User, Trophy, Award, Clapperboard,
  Camera, Music, Scissors, Sparkles, PenTool, Palette,
  Globe, FileText, Wand2, Brush, Volume2, ExternalLink, MapPin, GraduationCap, CalendarDays,
  Film, FileVideoCamera, UserStar, BookOpen, Theater, Shirt, MirrorRound,
  Piano, MicVocal, Headphones, SlidersHorizontal, Medal
} from "lucide-react";
import type { Metadata } from "next";
import { queryCached as query } from "@/lib/db";
import { getPersonHead, pageId } from "@/lib/page-heads";
import {
  CATEGORY_ICON_MAPPING,
  CATEGORY_GROUPS_MAPPING,
  formatNamesList,
  personDisplayName,
  getPersonIdsForStaticBuild,
  getExternalAwardsForYears,
  computeBadgesFromBatch,
  buildAwardContextsFromBatch,
  getRPCategoryMappingsBatch,
  getReverseCanonicalMap,
  getPersonHonors,
  OtherAwards,
  AwardPopoverContext,
  AwardPopoverNominee,
} from "@/lib/awards";
import { PersonAwardsBrowser } from "@/components/person-awards-browser";
import { OtherAwardsRow } from "@/components/award-icons";
import { BackButton } from "@/components/back-button";
import Link from "@/components/site-link";
import { HexIcon } from "@/components/admit-one/hex-icon";
import { PersonTickets, type PersonTicketItem } from "@/components/person/PersonTickets";
import { isRankOnlyYear, getYearRanks } from "@/lib/year-rank";
import { slugify } from "@/lib/awards";

// Rebuilt at most weekly. Admin saves refresh the affected pages straight away (lib/refresh-site.ts), so
// this only limits how often crawlers can make a page re-read the database; daily was ~150k rebuilds a month.
export const revalidate = 604800;

// Only Rich's recent nominees are pre-built at deploy time (see getFilmIdsForStaticBuild); the rest build on first visit.
export async function generateStaticParams() {
  const ids = await getPersonIdsForStaticBuild();
  return ids.map(id => ({ id: String(id) }));
}

type Props = {
  params: Promise<{ id: string }>;
};

const CATEGORY_GROUPS = [
  { id: "film", label: "Film", icons: ["film", "filevideo", "globe", "wand", "brush", "file"] },
  { id: "directing", label: "Directing & Editing", icons: ["clapperboard", "scissors"] },
  { id: "acting", label: "Acting", icons: ["userstar", "user"] },
  { id: "writing", label: "Writing", icons: ["pentool", "bookopen"] },
  { id: "visual", label: "Visual", icons: ["camera", "theater", "shirt", "mirror", "sparkles"] },
  { id: "sound", label: "Sound & Music", icons: ["piano", "micvocal", "headphones", "sliders"] },
];

function getCategoryIcon(iconName: string) {
  const icons: Record<string, React.ElementType> = {
    trophy: Trophy, clapperboard: Clapperboard, user: User, camera: Camera,
    music: Music, scissors: Scissors, sparkles: Sparkles, pen: PenTool,
    palette: Palette, globe: Globe, file: FileText, wand: Wand2, brush: Brush, volume: Volume2,
    film: Film, filevideo: FileVideoCamera, userstar: UserStar, pentool: PenTool,
    bookopen: BookOpen, theater: Theater, shirt: Shirt, mirror: MirrorRound,
    piano: Piano, micvocal: MicVocal, headphones: Headphones, sliders: SlidersHorizontal,
  };
  return icons[iconName] || Award;
}

type BirthPlace = { city?: string; state?: string; country?: string };
type Education = { institution: string; degree?: string };

function formatDate(d: Date | string | null): string | null {
  if (!d) return null;
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function calcAge(birth: Date | string | null, death: Date | string | null = null): number | null {
  if (!birth) return null;
  const b = typeof birth === 'string' ? new Date(birth) : birth;
  const end = death ? (typeof death === 'string' ? new Date(death) : death) : new Date();
  return Math.floor((end.getTime() - b.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

function formatBirthPlace(bp: BirthPlace | null): string | null {
  if (!bp) return null;
  return [bp.city, bp.state, bp.country].filter(Boolean).join(', ') || null;
}

/** Education / Honors: a stub of short lines, beside the stat cards (full width on phones). */
function ListStub({ label, icon: Icon, items }: { label: string; icon: React.ElementType; items: { main: React.ReactNode; sub?: string }[] }) {
  return (
    <div className="stock rounded-[10px] px-3 py-2 col-span-3 sm:col-span-1 sm:max-w-[17rem] text-left">
      <dt className="text-[9px] text-muted-foreground uppercase tracking-ticket flex items-center gap-1"><Icon className="w-3 h-3" />{label}</dt>
      {items.map((it, i) => (
        <dd key={i} className={`mt-1 ${i > 0 ? "pt-1 border-t-2 border-dotted border-perforation" : ""}`}>
          <span className="block text-xs leading-snug">{it.main}</span>
          {it.sub && <span className="block text-[10px] text-muted-foreground">{it.sub}</span>}
        </dd>
      ))}
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="stock rounded-[10px] px-2.5 sm:px-3 py-2 min-w-0 sm:min-w-[8.5rem] text-left">
      <dt className="text-[9px] text-muted-foreground uppercase tracking-[0.12em] sm:tracking-ticket leading-tight">{label}</dt>
      <dd className="font-display text-2xl sm:text-3xl font-black leading-none mt-1">{value}</dd>
      {sub && <dd className="text-[10px] text-muted-foreground mt-1">{sub}</dd>}
    </div>
  );
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const person = await getPersonHead((await props.params).id);
  if (!person) return {};
  return { title: `${person.name} · Rich Picks`, description: `${person.name} at the major film awards and in Rich’s own picks: every nomination, win, and film.` };
}

export default async function PersonPage(props: Props) {
  const params = await props.params;
  const personId = pageId(params.id);
  if (!personId) return notFound();

  const ALL_RP_CATEGORIES = Object.keys(CATEGORY_GROUPS_MAPPING);

  // Run all independent queries in parallel.
  const [personRes, rawNomRes, reverseMap, honors, undividedScreenplay] = await Promise.all([
    query(`
      SELECT person_id as id, name, nickname, is_inverted_name,
             birth_date, death_date, gender,
             birth_place, birth_name, original_script_name,
             education, wikipedia_url
      FROM people
      WHERE person_id = $1
    `, [personId]),
    query(`
      SELECT
        n.nomination_id,
        c.year,
        n.win,
        cat.name as category_name,
        o.short_name as org_name,
        f.film_id,
        f.title as film_title,
        r.role_name as character_role,
        ccm.canonical_category_id as cat_canonical_id,
        (SELECT title FROM songs cs JOIN nomination_songs ns ON cs.song_id=ns.song_id WHERE ns.nomination_id = n.nomination_id LIMIT 1) as song_title,
        (
          SELECT json_build_object(
            'film_title', wf.title,
            'people', COALESCE((
              SELECT json_agg(wp.name)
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
      JOIN films f USING (film_id)
      JOIN nomination_people np USING (nomination_id)
      LEFT JOIN roles r ON np.role_id = r.role_id
      LEFT JOIN category_canonical_map ccm ON ccm.category_id = cat.category_id
      WHERE np.person_id = $1
      ORDER BY c.year DESC, n.win DESC, f.title ASC
    `, [personId]),
    getReverseCanonicalMap(),
    // Person-only honors (film_id NULL) — shown in their own sidebar section, never in Awards History
    getPersonHonors(personId),
    getUndividedScreenplayCanonicals(),
  ]);

  if (personRes.rowCount === 0) return notFound();
  const person = personRes.rows[0];

  const rawNominations = rawNomRes.rows;
  // Original/adapted status for films with an undivided screenplay nomination (Globes etc.)
  const screenplaySources = await getScreenplaySources(
    rawNominations.filter((r: any) => r.cat_canonical_id && undividedScreenplay.has(Number(r.cat_canonical_id))).map((r: any) => r.film_id));

  // Where Rich gave a separate short documentary award, the other bodies' joins his entry
  const shortDocs = new Set(rawNominations.filter((r: any) => r.org_name === 'Rich Picks' && r.category_name === 'Documentary Short').map((r: any) => r.film_id));
  const shortDocAwards = shortDocs.size ? (await getRPCategoryMappingsBatch(['Documentary Short'])).get('Documentary Short') : undefined;

  const nominationsMap = new Map();
  const canonicalNameOf = (r: any): string => {
    if (shortDocs.has(r.film_id) && shortDocAwards?.has(r.cat_canonical_id)) return 'Documentary Short';
    const org = (r.org_name || "").toUpperCase();
    // Resolve to an RP canonical name via the DB-driven reverse map.
    // For Rich Picks rows, the category name is already canonical.
    // For all other orgs, look up via category_canonical_map → category_mappings.
    let canonicalName: string;
    if (org === 'RICH PICKS') {
      canonicalName = r.category_name;
    } else if (r.cat_canonical_id && undividedScreenplay.has(Number(r.cat_canonical_id))) {
      // Undivided screenplay awards go under Original or Adapted only when the film's status is known
      canonicalName = screenplayBucket(screenplaySources.get(r.film_id));
    } else if (r.cat_canonical_id && reverseMap.has(r.cat_canonical_id)) {
      canonicalName = reverseMap.get(r.cat_canonical_id)!;
    } else {
      // No exact mapping — keep the raw name so it can still be displayed
      // (e.g. SAG ensemble award, BAFTA Rising Star — genuinely distinct)
      canonicalName = r.category_name;
    }
    return canonicalName;
  };
  const shownYear = displayYears(rawNominations as any[], canonicalNameOf);
  for (const r of rawNominations) {
    const org = (r.org_name || "").toUpperCase();
    const canonicalName = canonicalNameOf(r);
    const year = shownYear.get(r)!;

    const entryKey = `${canonicalName}-${r.film_id}-${year}-${r.song_title || ''}`;

    if (!nominationsMap.has(entryKey)) {
      nominationsMap.set(entryKey, {
        ...r,
        year,
        category_name: canonicalName,
        hasRichPick: false,
        win: false,
        allNominationIds: [],
        contributingOrgs: []
      });
    }

    const entry = nominationsMap.get(entryKey);
    if (year !== r.year) entry.lateGrammy = true;
    entry.allNominationIds.push(r.nomination_id);
    if (org) entry.contributingOrgs.push(org);

    if (org === 'RICH PICKS') {
      entry.hasRichPick = true;
      entry.win = r.win;
      entry.nomination_id = r.nomination_id;
    }

    // Flag entries that appear solely because of a SAG Cast nomination,
    // so the UI can show an explanatory note and inject the SAG badge.
    if (org === 'SAG' && r.category_name === 'Cast In A Motion Picture' && canonicalName === 'Live-Action Feature') {
      entry.sourcedFromSagCast = true;
      entry.sagCastWin = r.win;
    }
  }

  foldSiblings(nominationsMap);
  const nominations = Array.from(nominationsMap.values());
  const totalNoms = nominations.filter(n => n.hasRichPick).length;
  const totalWins = nominations.filter(n => n.hasRichPick && n.win).length;

  const yearsToFetch = Array.from(new Set<number>([...nominations.map(n => n.year), ...rawNominations.map((r: any) => r.year)]));
  const distinctCatNames = [...new Set(nominations.map(n => n.category_name as string).filter(n => ALL_RP_CATEGORIES.includes(n)))];
  const [externalBatchAll, catMappings] = await Promise.all([
    getExternalAwardsForYears(yearsToFetch),
    getRPCategoryMappingsBatch(distinctCatNames),
  ]);
  const yearBatchMap = new Map<number, typeof externalBatchAll>();
  for (const row of externalBatchAll) {
    const yr = row.year!;
    if (!yearBatchMap.has(yr)) yearBatchMap.set(yr, []);
    yearBatchMap.get(yr)!.push(row);
  }

  // Fetch badge data per nomination
  for (const n of nominations) {
    const peopleNames = [person.name];
    if (person.is_inverted_name) {
      const parts = person.name.split(' ');
      if (parts.length > 1) {
        peopleNames.push(`${parts.slice(1).join(' ')} ${parts[0]}`);
      }
    }

    const rpMappings = catMappings.get(n.category_name)
      ?? (n.category_name === NEUTRAL_SCREENPLAY ? new Map([...undividedScreenplay].map(id => [id, 'exact' as const])) : new Map());
    const yearBatch = [...(yearBatchMap.get(n.year) ?? []), ...(n.lateGrammy ? (yearBatchMap.get(n.year + 1) ?? []).filter(row => row.short_name === 'Grammy') : [])];
    const badges = computeBadgesFromBatch(yearBatch, [n.film_id], [personId], n.category_name, rpMappings, n.song_title, peopleNames, n.year);
    const awardContexts = buildAwardContextsFromBatch(yearBatch, n.category_name, rpMappings, n.year);

    for (const orgName of (n.contributingOrgs || [])) {
      // orgName is already uppercased (from o.short_name.toUpperCase() above)
      const orgKey = (
        orgName === 'ACE' ? 'ace' :
        orgName === 'ADG' ? 'adg' :
        orgName === 'ASC' ? 'asc' :
        orgName === 'CDG' ? 'cdg' :
        orgName === 'MUAH' ? 'muah' :
        orgName === 'CAS' ? 'cas' :
        orgName === 'MPSE' ? 'mpse' :
        orgName === 'VES' ? 'ves' :
        orgName === 'ANNIE' ? 'annie' :
        orgName === 'GRAMMY' ? 'grammy' :
        orgName === 'SCL' ? 'scl' :
        orgName === 'OSCARS' ? 'oscar' :
        orgName === 'GLOBES' ? 'globe' :
        orgName === 'BAFTA' ? 'bafta' :
        orgName === 'SAG' ? 'sag' :
        orgName === 'DGA' ? 'dga' :
        orgName === 'PGA' ? 'pga' :
        orgName === 'WGA' ? 'wga' : null
      ) as keyof OtherAwards | null;
      if (orgKey && !(badges as any)[orgKey]) {
        const orgRow = yearBatch.find(row =>
          row.short_name.toUpperCase() === orgName &&
          row.film_id === n.film_id &&
          (row.person_id === personId || !row.person_id)
        );
        if (orgRow) {
          (badges as any)[orgKey] = orgRow.win ? 'won' : 'nominated';
        } else {
          // Nomination confirmed via contributingOrgs; win status unknown from batch
          (badges as any)[orgKey] = 'nominated';
        }
      }
    }
    
    // For entries sourced from a SAG Cast nomination, the person isn't linked
    // to that nomination individually so computeBadgesFromBatch won't pick it up.
    // Inject the SAG badge directly from the raw nomination result.
    if (n.sourcedFromSagCast && !(badges as any).sag) {
      (badges as any).sag = n.sagCastWin ? 'won' : 'nominated';
    }

    n.badges = badges;
    n.awardContexts = awardContexts;
    n.currentFilm = n.film_title;
    n.peopleIds = [personId];
  }

  // Build RP popover contexts for each (category, year) so the R hex badge
  // can show the full nominee list when clicked.
  const rpNoms = nominations.filter(n => n.hasRichPick);
  if (rpNoms.length > 0) {
    const rpCatNames = [...new Set(rpNoms.map(n => n.category_name as string))];
    const rpYears = [...new Set(rpNoms.map(n => n.year as number))];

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

    // Group by (category_name, year) → (film_id → entry)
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

    const rpContextMap = new Map<string, AwardPopoverContext>();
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

    for (const n of rpNoms) {
      n.rpContext = rpContextMap.get(`${n.category_name}||${n.year}`) ?? null;
    }
  }

  // Group by category group.
  // CATEGORY_GROUPS_MAPPING only covers RP canonical names. For external-org
  // nominations (e.g. SAG "Cast In A Motion Picture", BAFTA "EE Rising Star Award")
  // that didn't resolve to an RP canonical, fall back to inferring the group from
  // the category name text rather than defaulting everything to "film".
  function inferGroup(categoryName: string): string {
    const l = categoryName.toLowerCase();
    if (l.includes('actor') || l.includes('actress') || l.includes('performance') ||
        l.includes('cast') || l.includes('rising star') || l.includes('ensemble')) return 'acting';
    if (l.includes('art direction')) return 'visual';
    if (l.includes('direct')) return 'directing';
    if (l.includes('editing') || l.includes('edited')) return 'directing';
    if (l.includes('screenplay') || l.includes('writing') || l.includes('script')) return 'writing';
    if (l.includes('cinematograph') || l.includes('production design') || l.includes('costume') ||
        l.includes('make-up') || l.includes('makeup') || l.includes('effects') || l.includes('visual fx')) return 'visual';
    if (l.includes('score') || l.includes('song') || l.includes('music') || l.includes('sound')) return 'sound';
    return 'film';
  }

  const groupedNomsMap = new Map<string, any[]>();
  nominations.forEach((nom: any) => {
    const groupName = CATEGORY_GROUPS_MAPPING[nom.category_name] ?? inferGroup(nom.category_name);
    if (!groupedNomsMap.has(groupName)) {
      groupedNomsMap.set(groupName, []);
    }
    groupedNomsMap.get(groupName)!.push(nom);
  });

  const groupedNoms = CATEGORY_GROUPS
    .map(g => ({
      id: g.id,
      label: g.label,
      noms: groupedNomsMap.get(g.id) || []
    }))
    .filter(g => g.noms.length > 0);

  // ── header ticket: the most recent Rich Picks win, else the most recent nomination (needs a graded film) ──
  const rpAll = nominations.filter(n => n.hasRichPick).sort((a, b) => b.year - a.year);
  const gradeRes = rpAll.length
    ? await query(`SELECT film_id, grade FROM reviews WHERE film_id = ANY($1::int[]) AND grade IS NOT NULL AND grade <> ''`, [[...new Set(rpAll.map(n => n.film_id))]])
    : { rows: [] as any[] };
  const gradeOf = new Map<number, string>(gradeRes.rows.map((r: any) => [r.film_id, r.grade]));
  const TICKET_LIMIT = 3;
  const rpWins = rpAll.filter(n => n.win);
  const ticketPool = rpWins.length ? rpWins : rpAll;   // already most recent first
  const shown = ticketPool.slice(0, TICKET_LIMIT);
  // Few 2012–2014 films have grades: the other tickets show the film's rank in its year
  const rankYears = [...new Set(shown.filter(n => !gradeOf.has(n.film_id) && isRankOnlyYear(n.year)).map(n => n.year as number))];
  const ranksByYear = new Map(await Promise.all(rankYears.map(async y => [y, await getYearRanks(y)] as const)));
  const groupOf = (cat: string) => CATEGORY_GROUPS_MAPPING[cat] ?? inferGroup(cat);
  const tickets: PersonTicketItem[] = shown.map(n => ({
    key: `${n.category_name}-${n.film_id}-${n.year}`,
    year: n.year,
    win: !!n.win,
    filmId: n.film_id,
    film: n.film_title,
    category: categoryLabel(n.category_name, n.year),
    categoryHref: `/categories/${slugify(pageCategory(n.category_name))}`,
    role: n.character_role ?? null,
    grade: gradeOf.get(n.film_id) ?? null,
    rank: ranksByYear.get(n.year)?.get(n.film_id) ?? null,
    group: groupOf(n.category_name),
    groupLabel: CATEGORY_GROUPS.find(g => g.id === groupOf(n.category_name))?.label ?? "Film",
  }));
  const moreTickets = Math.max(0, ticketPool.length - TICKET_LIMIT);
  const allYears = nominations.map(n => n.year as number);
  const span = allYears.length ? [Math.min(...allYears), Math.max(...allYears)] : null;
  const nameWords = personDisplayName(person).split(/\s+/).filter((w: string) => /^\p{L}/u.test(w));
  const initials = (nameWords.length > 1 ? nameWords[0][0] + nameWords[nameWords.length - 1][0] : (nameWords[0]?.[0] ?? "")).toUpperCase();
  const education = (person.education as Education[] | null) ?? [];

  // Compute total external wins
  let externalWins = 0;
  for (const n of nominations) {
    if (n.badges) {
      externalWins += Object.values(n.badges).filter(b => b === "won").length;
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      {/* Hero */}
      <div className="pt-8 md:pt-10 pb-10 px-6 md:px-10 border-b border-dashed border-border">
        <div className="max-w-6xl mx-auto">
          <BackButton
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
            iconClassName="w-4 h-4"
            label="Back"
          />

          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
            <div className="min-w-0 lg:flex-1 flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
              {/* portrait: a gold-ringed hexagon with initials */}
              <span aria-hidden className="w-24 h-28 md:w-28 md:h-32 clip-hexagon shrink-0 flex items-center justify-center" style={{ background: "var(--primary)" }}>
                <span className="clip-hexagon flex items-center justify-center font-display font-black text-4xl md:text-5xl text-primary"
                  style={{ width: "calc(100% - 4px)", height: "calc(100% - 4px)", background: "color-mix(in srgb, var(--primary) 14%, var(--background))" }}>
                  {initials || <User className="w-10 h-10" />}
                </span>
              </span>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <h1 className={`font-display font-black uppercase ${/[()]/.test(personDisplayName(person)) ? "leading-none" : "leading-[0.85]"} text-balance [overflow-wrap:anywhere] sm:[overflow-wrap:normal] ${personDisplayName(person).length > 18 ? "text-5xl md:text-6xl" : "text-5xl md:text-7xl"}`}>
                  {personDisplayName(person)}
                </h1>
                {person.original_script_name && (
                  <p className="font-display text-2xl md:text-3xl text-muted-foreground mt-1">{person.original_script_name}</p>
                )}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 mt-3 text-sm text-muted-foreground">
                  {person.birth_name && person.birth_name !== person.name && (
                    <span className="italic">born {person.birth_name}</span>
                  )}
                  {person.birth_date && (
                    <span>
                      {formatDate(person.birth_date)}
                      {!person.death_date && <span className="opacity-70"> · age {calcAge(person.birth_date)}</span>}
                    </span>
                  )}
                  {person.death_date && (
                    <span>
                      {person.birth_date ? `${new Date(person.birth_date).getUTCFullYear()}–` : ''}{new Date(person.death_date).getUTCFullYear()}
                      <span className="opacity-70"> · age {calcAge(person.birth_date, person.death_date)}</span>
                    </span>
                  )}
                  {formatBirthPlace(person.birth_place) && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {formatBirthPlace(person.birth_place)}
                    </span>
                  )}
                  {person.wikipedia_url && (
                    <a href={person.wikipedia_url} target="_blank" rel="noopener noreferrer"
                      className="touch-target flex items-center gap-1 text-accent hover:text-primary transition-colors">
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      Wikipedia
                    </a>
                  )}
                </div>

                {/* at a glance */}
                <dl className="mt-5 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:justify-start">
                  <StatCard label="Rich Picks wins" value={totalWins} sub={totalNoms ? `of ${totalNoms} ${totalNoms === 1 ? "nomination" : "nominations"}` : "not yet nominated"} />
                  <StatCard label="Other awards won" value={externalWins} sub="across all bodies" />
                  {span && <StatCard label="Honored" value={span[0] === span[1] ? String(span[0]) : `${span[0]}–${span[1]}`} sub={`${nominations.length} ${nominations.length === 1 ? "nomination" : "nominations"} in all`} />}
                  {education.length > 0 && (
                    <ListStub label="Education" icon={GraduationCap}
                      items={education.map(e => ({ main: e.institution, sub: e.degree ?? undefined }))} />
                  )}
                  {/* person-only awards with no film (Cecil B. DeMille, Rising Star, …) */}
                  {honors.length > 0 && (
                    <ListStub label="Honors" icon={Medal}
                      items={honors.map(h => ({ main: <>{h.categoryName}{!h.win && <span className="text-muted-foreground"> (nominee)</span>}</>, sub: `${h.orgDisplayName} · ${h.year}` }))} />
                  )}
                </dl>
              </div>
            </div>

            {tickets.length > 0 && (
              <div className="min-w-0 w-full lg:w-[26rem] xl:w-[28rem] shrink-0">
                <PersonTickets items={tickets} more={moreTickets} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 md:px-10 py-12">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12">
          
          {/* Awards History */}
          <div id="awards" className="flex-1 min-w-0 scroll-mt-28">
            <h2 className="font-display text-3xl font-black uppercase leading-none mb-6 flex items-center gap-3">
              <HexIcon icon={Trophy} tone="gold" size="sm" />
              Award History
            </h2>

            <PersonAwardsBrowser groupedNoms={groupedNoms} wide />
          </div>

        </div>
      </main>
    </div>
  );
}
