import type { Metadata } from "next";
import { loadBrowseFilms } from "@/lib/browse-data";
import { FilmBrowser } from "@/components/films/FilmBrowser";

export const metadata: Metadata = { title: "Films · Rich Picks", description: "Every film Rich has graded, nominated, or has yet to see, by grade, year, and title." };
export const revalidate = 3600;

export default async function FilmsPage() {
  return <FilmBrowser films={await loadBrowseFilms()} />;
}
