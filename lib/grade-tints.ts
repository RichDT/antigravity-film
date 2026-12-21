// Grade colours, as the classic site had them: each letter prints on its own colour of ticket stock
// (A green, B periwinkle, C butter, D apricot, F coral), with oxblood ink on all of them. B moves off
// the classic sky blue so it can't be mistaken for the blue that marks considerations.
//
// TRIAL (2026-12-21): set GRADE_TINTS to false to go back to plain rose stock everywhere.
export const GRADE_TINTS = true;

export const GRADE_STOCK: Record<string, string> = {
  A: "#a9d3a0",
  B: "#b7b9ec",
  C: "#efd677",
  D: "#f2ae74",
  F: "#ec8b80",
};

const letters = (grade: string | null | undefined) =>
  (grade ?? "").split(/\/+/).map(g => g.trim()[0]?.toUpperCase()).filter((l): l is string => !!l && l in GRADE_STOCK);

function mix(a: string, b: string) {
  const n = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return "#" + x.map((v, i) => Math.round((v + y[i]) / 2).toString(16).padStart(2, "0")).join("");
}

/** The stock colour for a wide grade space (a ticket's stub): a split across two letters takes the colour between them. */
export function gradeStock(grade: string | null | undefined): string | undefined {
  if (!GRADE_TINTS) return undefined;
  const l = letters(grade);
  if (!l.length) return undefined;
  return l.length > 1 && l[0] !== l[1] ? mix(GRADE_STOCK[l[0]], GRADE_STOCK[l[1]]) : GRADE_STOCK[l[0]];
}

/** The background for a square grade with a diagonal: a split across two letters takes each colour on its side of the line. */
export function gradeSquareBackground(grade: string | null | undefined): string | undefined {
  if (!GRADE_TINTS) return undefined;
  const l = letters(grade);
  if (!l.length) return undefined;
  if (l.length > 1 && l[0] !== l[1]) return `linear-gradient(to bottom right, ${GRADE_STOCK[l[0]]} calc(50% - 0.5px), ${GRADE_STOCK[l[1]]} calc(50% + 0.5px))`;
  return GRADE_STOCK[l[0]];
}
