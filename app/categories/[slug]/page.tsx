import { HexIcon } from "@/components/admit-one/hex-icon";
import { considerationRows } from "@/lib/consideration-rows";
import { getConsiderationYears, getConsiderationsGrouped, getConsiderationAwards } from "@/lib/awards";
import { queryCached as query } from "@/lib/db";
import type { ConsiderationYear } from "@/components/category-timeline";
import React from "react";
import Link from "next/link";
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
    film: Film, filevideo: FileVideoCamera, userstar: UserStar, pentool: PenTool,
    bookopen: BookOpen, theater: Theater, shirt: Shirt, mirror: MirrorRound,
    piano: Piano, micvocal: MicVocal, headphones: Headphones, sliders: SlidersHorizontal,
  };
  return icons[iconName] || Award;
}

function isActingCategory(name: string): boolean {
  return name.toLowerCase().includes("actor") || name.toLowerCase().includes("actress");
}


function HallOfFameTable({ entries }: { entries: HallOfFameEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="stock rounded-[14px] overflow-hidden sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="px-4 pt-4 pb-3 border-b-2 border-dashed border-perforation">
        <h3 className="font-display text-2xl font-black uppercase leading-none flex items-center gap-2">
          <Trophy className="w-4 h-4 text-accent" />
          Hall of Fame
        </h3>
        <p className="text-xs text-muted-foreground mt-1">All-time leading nominees &amp; winners in this category</p>
      </div>
      <div className="divide-y-2 divide-dotted divide-perforation">
        {entries.map((entry, index) => (
          <div key={index} className="px-4 py-2.5 flex items-center justify-between hover:bg-secondary transition-colors">
            <span className="text-sm font-medium truncate pr-4 text-foreground/90" title={entry.name}>
              {entry.name}
            </span>
            <div className="flex items-center gap-3 text-xs flex-shrink-0">
              <span className="flex items-center gap-1 w-8 justify-end" title="Wins">
                <span className="font-bold text-accent">{entry.wins}</span>
                <Trophy className="w-3 h-3 text-accent" />
              </span>
              <span className="flex items-center gap-1 w-8 justify-end text-muted-foreground" title="Nominations">
                <span className="font-medium">{entry.nominations}</span>
                <Circle className="w-2.5 h-2.5" fill="currentColor" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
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
  const Icon = getCategoryIcon(categoryDef.icon);
  const isActing = isActingCategory(categoryDef.name);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <div className="pt-10 md:pt-12 pb-8 px-6 md:px-10 border-b border-dashed border-border">
        <div className="max-w-4xl mx-auto">
          <BackButton
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
            iconClassName="w-4 h-4"
            label="All Categories"
          />

          <div className="flex items-center gap-4">
            <HexIcon icon={Icon} tone="gold" size="lg" />
            <div className="min-w-0">
              <h1 className="font-display text-5xl md:text-7xl font-black uppercase leading-[0.85] text-balance">
                {categoryDef.name}
              </h1>
              <p className="text-sm text-muted-foreground mt-2">{categoryDef.description}</p>
            </div>
          </div>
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
            <HallOfFameTable entries={topNominees} />
          </div>
        </div>

        {/* Hall of Fame Sidebar (Mobile) */}
        <div className="mt-12 lg:hidden">
          <HallOfFameTable entries={topNominees} />
        </div>

        {/* Stats summary at bottom */}
        {years.length > 0 && (
          <div className="mt-8 pt-8 border-t border-border/50">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{years.length} years of recorded history</span>
              <Link href="/categories" className="touch-target hover:text-foreground transition-colors flex items-center gap-1">
                <ChevronLeft className="w-4 h-4" /> Back to taxonomy
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
