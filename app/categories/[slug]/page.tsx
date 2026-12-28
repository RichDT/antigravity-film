import { HexIcon } from "@/components/admit-one/hex-icon";
import { YearTicket, type YearTicketFilm } from "@/components/year/YearHeaderExtras";
import { ConsideringBanner } from "@/components/ConsideringBanner";
import { PodiumHallOfFame } from "@/components/category/CategoryHeaderExtras";
import { AgreementStrip } from "@/components/category/AgreementStrip";
import { agreementRows, richWinnersByYear } from "@/lib/category-agreement";
import { loadTickets } from "@/lib/home-data";
import { gv } from "@/lib/home-rank";
import { isRankOnlyYear, getYearRanks } from "@/lib/year-rank";
import { considerationRows } from "@/lib/consideration-rows";
import { getConsiderationYears, getConsiderationsGrouped, getConsiderationAwards } from "@/lib/awards";
import { queryCached as query } from "@/lib/db";
import type { ConsiderationYear } from "@/components/category-timeline";
import React from "react";
import Link from "@/components/site-link";
import { notFound } from "next/navigation";
import {
  ChevronLeft,
  Trophy,
  User,
  Clapperboard,
  Camera,
  Music,
  Scissors,
  Sparkles,
  PenTool,
  Palette,
  Globe,
  FileText,
  Wand2,
  Brush,
  Volume2,
  Award,
  Circle,
  Film,
  FileVideoCamera,
  UserStar,
  Users,
  BookOpen,
  Theater,
  Shirt,
  MirrorRound,
  Piano,
  MicVocal,
  Headphones,
  SlidersHorizontal,
} from "lucide-react";
import { CategoryTimeline } from "@/components/category-timeline";
import { BackButton } from "@/components/back-button";

import {
  getAllCategories,
  getCategoryBySlug,
  getYearsForCategory,
  getTopNomineesForCategory,
  HallOfFameEntry,
} from "@/lib/awards";

// ISR: Re-generate this page at most once per hour on production.
export const revalidate = 86400;

export async function generateStaticParams() {
  const categories = await getAllCategories();
  return categories.map((cat: { slug: string }) => ({ slug: cat.slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const category = await getCategoryBySlug(params.slug);
  if (!category) return { title: 'Category Not Found' };

  return {
    title: `${category.name} Winners | Rich Picks`,
    description: `A historical timeline of ${category.name} winners and nominees.`
  };
}

function getCategoryIcon(iconName: string) {
  const icons: Record<string, React.ElementType> = {
    trophy: Trophy, clapperboard: Clapperboard, user: User, camera: Camera,
    music: Music, scissors: Scissors, sparkles: Sparkles, pen: PenTool,
    palette: Palette, globe: Globe, file: FileText, wand: Wand2, brush: Brush, volume: Volume2,
    film: Film, filevideo: FileVideoCamera, userstar: UserStar, users: Users, pentool: PenTool,
    bookopen: BookOpen, theater: Theater, shirt: Shirt, mirror: MirrorRound,
    piano: Piano, micvocal: MicVocal, headphones: Headphones, sliders: SlidersHorizontal,
  };
  return icons[iconName] || Award;
}

function isActingCategory(name: string): boolean {
  return name.toLowerCase().includes("actor") || name.toLowerCase().includes("actress");
}


export default async function CategoryDetailPage(props: Props) {
  const params = await props.params;
  const categoryDef = await getCategoryBySlug(params.slug);

  if (!categoryDef) {
    notFound();
  }

  const years = await getYearsForCategory(categoryDef.name);
  // years whose Rich Picks nominations aren't out yet: show Rich's considerations in this category instead
  const [considerationYears, rpYearsRes] = await Promise.all([
    getConsiderationYears(),
    query(`SELECT DISTINCT cer.year FROM nominations n JOIN ceremonies cer USING (ceremony_id) JOIN awards aw ON aw.award_id = cer.award_id
           JOIN organizations o ON o.organization_id = aw.organization_id WHERE o.short_name = 'Rich Picks'`),
  ]);
  const rpYears = new Set(rpYearsRes.rows.map((r: any) => r.year as number));
  const considering: ConsiderationYear[] = [];
  for (const y of considerationYears.filter(y => y >= 2005 && !rpYears.has(y))) {
    const grouped = await getConsiderationsGrouped(y);
    const entries = grouped[categoryDef.name];
    if (!entries?.length) continue;
    const awards = (await getConsiderationAwards(y, { [categoryDef.name]: entries }))[categoryDef.name];
    considering.push({ year: y, rows: considerationRows(categoryDef.name, entries, awards), awardContexts: awards?.awardContexts });
  }
  const topNominees = await getTopNomineesForCategory(categoryDef.name);

  // ── header: the latest Rich Picks winner (or the highest graded so far while a year is open) ──
  const agreement = agreementRows(years, categoryDef.name, categoryDef.group);
  const openYear = considering.find(c => c.rows.length > 0);
  const openYears = considering.filter(c => c.rows.length > 0).map(c => c.year).sort((a, b) => b - a);
  const latest = years.filter(y => y.winner).sort((a, b) => b.year - a.year)[0];
  // someone up for several films stands once for each here, so the highest graded of all leads
  const openFilms = (openYear?.rows ?? []).flatMap(({ nominee: n }) => (n.performances?.length ?? 0) > 1
    ? n.performances!.map(p => ({ ...n, film: p.film, film_id: p.film_id, performances: [p] })) : [n]);
  const candidateIds = [...new Set([...openFilms.map(n => n.film_id), latest?.winner?.film_id].filter((id): id is number => !!id))];
  const gradeRes = candidateIds.length
    ? await query(`SELECT film_id, grade FROM reviews WHERE film_id = ANY($1::int[]) AND grade IS NOT NULL AND grade <> ''`, [candidateIds])
    : { rows: [] as any[] };
  const gradeOf = new Map<number, string>(gradeRes.rows.map((r: any) => [r.film_id, r.grade]));
  const openLeader = openFilms
    .filter(n => n.film_id && gradeOf.has(n.film_id))
    .sort((a, b) => gv(gradeOf.get(b.film_id!)!) - gv(gradeOf.get(a.film_id!)!))[0];
  const pick = openLeader ? { n: openLeader, year: openYear!.year, label: "Highest graded so far" }
    : latest?.winner ? { n: latest.winner, year: latest.year, label: `Rich Picks ${categoryDef.name}` } : null;
  let headerTicket: YearTicketFilm | null = null;
  const pickRank = pick?.n.film_id && !gradeOf.has(pick.n.film_id) && isRankOnlyYear(pick.year)
    ? (await getYearRanks(pick.year)).get(pick.n.film_id) ?? null : null;
  if (pick?.n.film_id && (gradeOf.has(pick.n.film_id) || pickRank)) {
    const n = pick.n;
    const isFilmRow = categoryDef.group === "film" || n.name === n.film;
    const crew = isFilmRow ? (await loadTickets([n.film_id!]))[n.film_id!] : null;
    const personId = n.contributors?.length === 1 ? n.contributors[0].id : n.id;
    const character = n.performances?.[0]?.character ?? n.character;
    headerTicket = {
      filmId: n.film_id!,
      title: isFilmRow ? n.film : n.name,
      titleHref: isFilmRow || !personId ? undefined : `/person/${personId}`,
      grade: gradeOf.get(n.film_id!) ?? "",
      rank: pickRank,
      directors: [],
      stats: null,
      rows: isFilmRow
        ? (crew?.directors.length ? [{ label: crew.directors.length > 1 ? "Dirs." : "Dir.", value: crew.directors.join(", ") }] : [])
        : [
            { label: "Film", value: <Link href={`/film/${n.film_id}`} className="hover:underline">{n.film}</Link> },
            ...(isActingCategory(categoryDef.name) && character ? [{ label: "Role", value: character }] : []),
          ],
    };
  }
  const Icon = getCategoryIcon(categoryDef.icon);
  const longTitle = categoryDef.name.split(/[\s-]/).some((w: string) => w.length > 10);
  const isActing = isActingCategory(categoryDef.name);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <div className="pt-10 md:pt-12 pb-8 px-6 md:px-10 border-b border-dashed border-border">
        <div className="max-w-6xl mx-auto">
          <BackButton
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
            iconClassName="w-4 h-4"
            label="All Categories"
          />

          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-12">
            <div className={`flex items-center gap-4 min-w-0 ${longTitle ? "lg:w-[28rem]" : "lg:w-[24rem]"} shrink-0`}>
              <HexIcon icon={Icon} tone="gold" size="lg" />
              <div className="min-w-0">
                {/* a very long word (Cinematography, Documentary) is set smaller, so it isn’t cut off or run into the ticket */}
                <h1 className={`font-display ${longTitle ? "text-[min(2.5rem,10vw)] lg:text-[3.5rem]" : "text-5xl"} md:text-7xl font-black uppercase leading-[0.85] text-balance`}>
                  {categoryDef.name}
                </h1>
                <p className="text-sm text-muted-foreground mt-2">{categoryDef.description}</p>
              </div>
            </div>
            {(headerTicket || agreement.length > 0) && (
              <div className="min-w-0 lg:flex-1 lg:flex lg:justify-center">
                <div className="min-w-0 w-full lg:max-w-[32rem]">
                  {headerTicket && pick && <YearTicket film={headerTicket} label={pick.label} year={pick.year} />}
                  <AgreementStrip rows={agreement} richYears={richWinnersByYear(years)} categoryName={categoryDef.name} />
                </div>
              </div>
            )}
          </div>

          {openYears.length > 0 && (
            <ConsideringBanner title="Under Consideration" className="mt-8">
              Rich Picks nominations for {openYears.map((y, i) => (
                <span key={y}>{i > 0 && (i < openYears.length - 1 ? ", " : openYears.length > 2 ? ", and " : " and ")}<a href={`#y${y}`}>{y}</a></span>
              ))} have not been announced yet. The blue {openYears.length > 1 ? "cards below show" : "card below shows"} Rich’s current considerations for {categoryDef.name}.
              {" "}<Link href="/picks">Make your own community picks →</Link>
            </ConsideringBanner>
          )}
        </div>
      </div>

      {/* Main content - Timeline of years */}
      <main className="max-w-6xl mx-auto px-6 md:px-10 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-12 items-start">

          {/* Timeline */}
          <CategoryTimeline
            years={years}
            isActing={isActing}
            categoryGroup={categoryDef.group}
            categoryName={categoryDef.name}
            considering={considering}
          />

          {/* Hall of Fame Sidebar (Desktop) */}
          <div className="hidden lg:block self-stretch">
            <PodiumHallOfFame entries={topNominees} />
          </div>
        </div>

        {/* Hall of Fame Sidebar (Mobile) */}
        <div className="mt-12 lg:hidden">
          <PodiumHallOfFame entries={topNominees} />
        </div>

        {/* Stats summary at bottom */}
        {years.length > 0 && (
          <div className="mt-8 pt-8 border-t border-border/50">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{years.length} {years.length === 1 ? 'year' : 'years'} of recorded history</span>
              <Link href="/categories" className="touch-target hover:text-foreground transition-colors flex items-center gap-1">
                <ChevronLeft className="w-4 h-4" /> All categories
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
