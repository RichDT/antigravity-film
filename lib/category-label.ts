/** Years when a Rich Picks award was given under a different name from today's. */
const NAMES_BY_YEAR: Record<string, Record<number, string>> = {
  // From 2007 to 2014 the award took features and shorts alike, as Documentary still does.
  "International Feature": Object.fromEntries([2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014].map(y => [y, "International"])),
  // In 2006 features and shorts had an award each; the shorts' is stored as Documentary Short.
  "Documentary": { 2006: "Documentary Feature" },
};

/** The name a Rich Picks category had in a given year. For display only: links and matching use the stored name. */
export function categoryLabel(name: string, year: number | string): string {
  return NAMES_BY_YEAR[name]?.[Number(year)] ?? name;
}

/** Awards given separately in some years that belong to a category of today, and have no page of their own. */
const PART_OF: Record<string, string> = { "Documentary Short": "Documentary" };

/** The category whose page covers this award. */
export const pageCategory = (name: string): string => PART_OF[name] ?? name;

/** The separate awards a category's page also covers. */
export const partsOf = (name: string): string[] => Object.keys(PART_OF).filter(p => PART_OF[p] === name);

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
