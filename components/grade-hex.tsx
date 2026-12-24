/** The colours a grade letter prints in, as classes: the inks in lib/grade-tints.ts, with oxblood lettering. */
export function getGradeColor(grade: string): string {
  const colors: Record<string, string> = {
    A: "bg-[#a9d3a0] text-ink", B: "bg-[#b7b9ec] text-ink", C: "bg-[#efd677] text-ink", D: "bg-[#f2ae74] text-ink", F: "bg-[#ec8b80] text-ink",
  };
  return colors[grade?.charAt(0) ?? ""] || "bg-muted text-muted-foreground";
}
