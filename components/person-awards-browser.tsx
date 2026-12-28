'use client';

import { categoryLabel, pageCategory } from "@/lib/category-label";
import { CARD_TONE } from "@/components/admit-one/card-tone";
import React, { useState } from 'react';
import Link from '@/components/site-link';
import { OtherAwardsRow, RichPicksHexBadge } from "@/components/award-icons";
import { HexIcon } from "@/components/admit-one/hex-icon";
import { groupIcon } from "@/components/person/group-icons";

function slugify(text: string) {
  return text.toString().toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/--+/g, '-').replace(/^-+/, '').replace(/-+$/, '');
}

export function formatNamesList(people: { name: string, lastName?: string }[]): string {
    if (!people || people.length === 0) return "";
    const uniquePeopleMap = new Map<string, any>();
    people.forEach(p => uniquePeopleMap.set(p.name, p));
    const uniquePeople = Array.from(uniquePeopleMap.values());
    const sortedPeople = [...uniquePeople].sort((a, b) => {
        const aLast = (a.lastName || a.name.trim().split(/\s+/).pop() || '').toLowerCase();
        const bLast = (b.lastName || b.name.trim().split(/\s+/).pop() || '').toLowerCase();
        return aLast.localeCompare(bLast);
    });
    const names = sortedPeople.map(p => p.name);
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

type GroupedNom = {
  id: string;
  label: string;
  noms: any[];
};

type Props = {
  groupedNoms: GroupedNom[];
  /** No sidebar beside it: use the full width */
  wide?: boolean;
};

export function PersonAwardsBrowser({ groupedNoms, wide = false }: Props) {
  const [showOnlyRichPicks, setShowOnlyRichPicks] = useState(false);

  // Filter logic
  const displayedGroups = groupedNoms.map(group => {
    return {
      ...group,
      noms: showOnlyRichPicks 
        ? group.noms.filter(nom => nom.hasRichPick)
        : group.noms
    };
  }).filter(group => group.noms.length > 0);

  return (
    <div>
      {/* Toggle Controls */}
      <div className="flex items-center justify-end mb-6">
        <label className="flex items-center gap-2 cursor-pointer group">
          <span className={`text-sm font-medium transition-colors ${showOnlyRichPicks ? 'text-muted-foreground' : 'text-foreground'}`}>All Guilds</span>
          <div className="relative inline-flex items-center h-6 rounded-full w-11 bg-secondary border border-border shadow-inner transition-colors focus-within:ring-2 focus-within:ring-accent/50">
            <input 
              type="checkbox" 
              className="sr-only peer"
              checked={showOnlyRichPicks}
              onChange={(e) => setShowOnlyRichPicks(e.target.checked)}
            />
            <span className={`inline-block w-4 h-4 transform bg-accent rounded-full transition-transform duration-200 ease-in-out ${showOnlyRichPicks ? 'translate-x-6' : 'translate-x-1'}`} />
          </div>
          <span className={`text-sm font-medium transition-colors ${showOnlyRichPicks ? 'text-foreground' : 'text-muted-foreground'}`}>Rich Picks Only</span>
        </label>
      </div>

      {displayedGroups.length === 0 ? (
        <p className="stock text-muted-foreground italic p-6 rounded-[14px]">
          {showOnlyRichPicks ? "No Rich Picks nominations found." : "No nominations found."}
        </p>
      ) : (
        <div className={`grid grid-cols-1 md:grid-cols-2 ${wide ? "xl:grid-cols-3" : ""} gap-4 lg:gap-6 items-start`}>
          {displayedGroups.map((group, groupIdx) => {
            const tone = CARD_TONE[group.noms.some((n: any) => n.hasRichPick && n.win) ? "decided" : "open"];
            return (
            <div
              key={group.id}
              className={`stock rounded-[14px] overflow-hidden flex flex-col ${tone.card} animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-both`}
              style={{ animationDelay: `${groupIdx * 100}ms` }}
            >
              {/* Group Header */}
              <div className={`px-4 pt-4 pb-3 border-b-2 border-dashed ${tone.top} flex items-center gap-2.5`}>
                <HexIcon icon={groupIcon(group.id)} tone={tone.icon} size="sm" />
                <h3 className="font-display text-2xl font-black uppercase leading-none">{group.label}</h3>
              </div>

              {/* Nominees List */}
              <div className="divide-y-2 divide-dotted divide-perforation">
                {group.noms.map((nom: any) => {
                  const badges = nom.badges || {};
                  const isWon = nom.win;
                  const isFaint = !nom.hasRichPick;

                  return (
                    <div 
                      key={nom.nomination_id || nom.film_id + nom.category_name} 
                      className={`pl-5 pr-4 py-3.5 group/item transition-all duration-300 ${isWon ? 'shadow-[inset_4px_0_0_var(--primary)]' : 'hover:bg-secondary'} ${isFaint ? 'dimmed-entry' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Link href={`/year/${nom.year}`} className="touch-target font-display font-black text-base leading-none text-muted-foreground hover:text-foreground">
                              {nom.year}
                            </Link>
                          </div>
                          <h4 className="font-display text-xl uppercase leading-[0.95] font-bold">
                            {nom.hasRichPick ? (
                              <Link href={`/categories/${slugify(pageCategory(nom.category_name))}`} className="touch-target hover:underline">
                                {categoryLabel(nom.category_name, nom.year)}
                              </Link>
                            ) : nom.category_name}
                          </h4>
                        </div>
                        <div className="flex-shrink-0">
                          {nom.hasRichPick && (
                            <RichPicksHexBadge
                              isWon={isWon}
                              rpContext={nom.rpContext}
                              categoryName={nom.category_name}
                              currentFilm={nom.currentFilm}
                              peopleIds={nom.peopleIds}
                            />
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        {nom.song_title && (
                          <p className="text-sm italic mb-2">
                            "{nom.song_title}"
                          </p>
                        )}
                        
                        <div className="text-[13px] leading-snug">
                          <Link href={`/film/${nom.film_id}`} className="touch-target font-medium hover:underline block">
                            {nom.film_title}
                          </Link>
                          {nom.character_role && (
                            <span className="text-muted-foreground block mt-1">as {nom.character_role}</span>
                          )}
                        </div>

                        {nom.sourcedFromSagCast && (
                          <p className="text-[11px] text-muted-foreground italic">
                            Appears due to SAG Cast in a Motion Picture nomination
                          </p>
                        )}

                        <div className="flex items-center justify-end pt-1">
                          <OtherAwardsRow
                            awards={badges}
                            categoryName={nom.category_name}
                            categoryGroup={group.id}
                            awardContexts={nom.awardContexts}
                            currentFilm={nom.currentFilm}
                            peopleIds={nom.peopleIds}
                          />
                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
