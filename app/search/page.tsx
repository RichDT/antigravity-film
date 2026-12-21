import { Metadata } from "next";
import { SearchInterface } from "@/components/search-interface";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Search | Rich Picks",
  description: "Search for films, directors, actors, and more across the entire film archive.",
};

export default function SearchPage() {
  return (
    <div className="min-h-screen bg-background">

      <main className="max-w-3xl mx-auto px-4 md:px-6 pt-10 pb-24">
        <header className="mb-8">
          <h1 className="font-display text-6xl md:text-7xl font-black uppercase leading-[0.85]">Search Archive</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Find any film, director, actor, or crew member across the entire collection.
          </p>
        </header>

        {/* Search Interface */}
        <Suspense fallback={<div className="text-center py-10 text-muted-foreground">Loading search...</div>}>
          <SearchInterface />
        </Suspense>
      </main>
    </div>
  );
}
