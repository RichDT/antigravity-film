// Year by year, did another awarding body give its award to Rich Picks' winner? Read entirely from the
// badges and popover contexts the category timeline already loads (lib/awards.ts getYearsForCategory).
import type { YearData } from "@/lib/awards";
import { winningFilms } from "@/lib/nominee-groups";

export const ORG_LABELS: Record<string, string> = {
  oscar: "Oscar", globe: "Globe", nbr: "NBR", sag: "SAG", dga: "DGA", bafta: "BAFTA", pga: "PGA", wga: "WGA", ace: "ACE",
  adg: "ADG", asc: "ASC", cdg: "CDG", muah: "MUAH", scl: "SCL", ves: "VES", cas: "CAS", mpse: "MPSE", annie: "Annie", grammy: "Grammy", spirit: "Spirit",
};

/** The bodies to compare: the Academy, BAFTA and the Globes (listed alphabetically, none ahead of the others), then the
 *  category's own guilds, by the same rules the badge row uses (components/award-icons.tsx OtherAwardsRow). */
export function comparisonOrgs(categoryName: string, group: string): string[] {
  const lower = categoryName.toLowerCase();
  const out = ["bafta", "globe", "oscar"];
  const add = (k: string) => { if (!out.includes(k)) out.push(k); };
  if (group === "acting" || lower.includes("actor") || lower.includes("actress")) add("sag");
  if (group === "directing" && lower.includes("direct")) add("dga");
  if (group === "film" || lower.includes("picture") || lower.includes("animated")) add("pga");
  if (group === "writing" || lower.includes("screenplay")) add("wga");
  if (lower.includes("editing") && !lower.includes("sound")) add("ace");
  if (lower.includes("production design") || lower.includes("art direction")) add("adg");
  if (lower.includes("cinematography")) add("asc");
  if (lower.includes("costum")) add("cdg");
  if (lower.includes("makeup") || lower.includes("make-up") || lower.includes("hairstyling")) add("muah");
  if (lower.includes("score") || lower.includes("song") || lower.includes("music")) add("scl");
  if (lower.includes("effects")) add("ves");
  if (lower.includes("animated")) add("annie");
  if (lower.includes("sound mixing")) add("cas");
  if (lower.includes("sound editing")) add("mpse");
  return out;
}

export type AgreementCell = { year: number; state: "agreed" | "differed" | "none"; theirs?: string };
/** Rich Picks' own winner for each year of the strip (null where none was named). */
export type RichWinnerYear = { year: number; rich: string | null };

const credit = (name: string | undefined, film: string | undefined) => (!name || name === film ? film ?? "" : `${name}, ${film}`);

export function richWinnersByYear(years: YearData[]): RichWinnerYear[] {
  const settled = years.filter(y => y.winner).sort((a, b) => a.year - b.year);
  if (!settled.length) return [];
  const byYear = new Map(settled.map(y => [y.year, y]));
  const out: RichWinnerYear[] = [];
  for (let yr = settled[0].year; yr <= settled[settled.length - 1].year; yr++) {
    const y = byYear.get(yr);
    // a tie names every winner
    const names = y?.winner ? [...new Set([y.winner, ...(y.tiedWinners ?? [])].flatMap(w => winningFilms(w).map(f => credit(w.name === w.film ? f : w.name, f))))] : [];
    out.push({ year: yr, rich: names.length ? names.join("; ") : null });
  }
  return out;
}
export type AgreementRow = { org: string; label: string; cells: AgreementCell[]; agreed: number; decided: number };

export function agreementRows(years: YearData[], categoryName: string, group: string): AgreementRow[] {
  const settled = years.filter(y => y.winner).sort((a, b) => a.year - b.year);
  if (!settled.length) return [];
  const first = settled[0].year, last = settled[settled.length - 1].year;
  const byYear = new Map(settled.map(y => [y.year, y]));
  const rows: AgreementRow[] = [];
  for (const org of comparisonOrgs(categoryName, group)) {
    const cells: AgreementCell[] = [];
    let agreed = 0, decided = 0;
    for (let yr = first; yr <= last; yr++) {
      const y = byYear.get(yr);
      // the body's own result for this year: a same-year section of its matching category, with a winner named
      const sections = (y?.awardContexts?.[org]?.sections ?? []).filter((s: any) => !s.shortlist && s.year == null);
      const winners = sections.flatMap((s: any) => s.nominees.filter((n: any) => n.isWinner));
      if (!y?.winner || winners.length === 0) { cells.push({ year: yr, state: "none" }); continue; }
      // in a tie, agreeing with either winner counts
      const badges = [y.winner, ...(y.tiedWinners ?? [])].flatMap((w: any) => [w.otherOtherAwards, ...(w.performances ?? []).filter((p: any) => p.win !== false).map((p: any) => p.badges)]).filter(Boolean);
      const won = badges.some((b: any) => b[org] === "won");
      decided++; if (won) agreed++;
      const theirs = winners.map((n: any) => credit(n.displayName, n.film)).join("; ");
      cells.push({ year: yr, state: won ? "agreed" : "differed", theirs });
    }
    if (decided > 0) rows.push({ org, label: ORG_LABELS[org] ?? org, cells, agreed, decided });
  }
  return rows;
}
