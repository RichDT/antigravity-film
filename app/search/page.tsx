import { Metadata } from "next";
import { SearchInterface } from "@/components/search-interface";
import { loadSearchFilters } from "@/lib/browse-data";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Search | Rich Picks",
  description: "Search for films, directors, actors, and more across the entire film archive.",
};
export const revalidate = 3600;

export default async function SearchPage() {
  const filters = await loadSearchFilters();
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 pt-10 pb-24">
      <header>
        <p className="text-[10px] uppercase tracking-ticket text-muted-foreground">The archive</p>
        <h1 className="mt-2 font-display text-7xl md:text-9xl font-black uppercase leading-[0.82]">Search</h1>
        <p className="mt-4 font-reading text-[17px] leading-relaxed text-muted-foreground max-w-2xl">
          Find any film, director, actor, or crew member across the entire collection, or browse films by year and by Rich’s grades and picks.
        </p>
      </header>
      <Suspense fallback={<div className="text-center py-10 text-muted-foreground">Loading search...</div>}>
        <SearchInterface {...filters} />
      </Suspense>
    </div>
  );
}
