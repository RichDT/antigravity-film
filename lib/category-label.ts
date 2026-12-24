/** Years when a Rich Picks award was given under a different name from today's. */
const NAMES_BY_YEAR: Record<string, Record<number, string>> = {
  // In 2008 the award took features and shorts alike, as Documentary still does.
  "International Feature": { 2008: "International" },
};

/** The name a Rich Picks category had in a given year. For display only: links and matching use the stored name. */
export function categoryLabel(name: string, year: number | string): string {
  return NAMES_BY_YEAR[name]?.[Number(year)] ?? name;
}
