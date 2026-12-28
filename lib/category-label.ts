/** Years when a Rich Picks award was given under a different name from today's. */
const NAMES_BY_YEAR: Record<string, Record<number, string>> = {
  // From 2007 to 2014 the award took features and shorts alike, as Documentary still does.
  "International Feature": Object.fromEntries([2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014].map(y => [y, "International"])),
};

/** The name a Rich Picks category had in a given year. For display only: links and matching use the stored name. */
export function categoryLabel(name: string, year: number | string): string {
  return NAMES_BY_YEAR[name]?.[Number(year)] ?? name;
}

/** Rules that applied to a Rich Picks category in one year only, shown as a footnote on that year's card. */
const NOTES_BY_YEAR: Record<string, Record<number, string>> = {
  "Live-Action Feature": {
    2006: "This year, international features weren’t eligible for Live-Action Feature and competed only in International Feature. The rule was later changed.",
  },
};

export function categoryNote(name: string, year: number | string): string | null {
  return NOTES_BY_YEAR[name]?.[Number(year)] ?? null;
}

/** "Directors", "Directors & producers": a job named for everyone who shares it. */
export function roleLabel(role: string, count: number): string {
  if (count < 2 || role === "Cast" || role.endsWith("s")) return role;
  if (role === "Director & producer") return "Directors & producers";
  return role.includes("&") ? role : `${role}s`;
}

const FILM_ROLE_ORDER = ["Director", "Director & producer", "Producer"];
/** A film's nominees by job, directors first. Live-Action Feature honors a film's producers; elsewhere an unknown job stays unnamed. */
export function filmRoles<T extends { role?: string }>(categoryName: string, people: T[]): [string, T[]][] {
  const roles = new Map<string, T[]>();
  for (const p of people) {
    const role = p.role || (categoryName === "Live-Action Feature" ? "Producer" : "");
    roles.set(role, [...(roles.get(role) ?? []), p]);
  }
  const rank = (r: string) => { const i = FILM_ROLE_ORDER.indexOf(r); return i < 0 ? FILM_ROLE_ORDER.length : i; };
  return [...roles].sort(([a], [b]) => rank(a) - rank(b));
}
