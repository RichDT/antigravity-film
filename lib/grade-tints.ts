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

/** The ink for one letter of a grade. A split grade is printed in two, half and half (see the stamps in ticket.tsx). */
export function gradeStock(grade: string | null | undefined): string | undefined {
  return GRADE_TINTS ? GRADE_STOCK[letters(grade)[0]] : undefined;
}

/** The same inks laid on thick, for the lines engraved in a stamp: each a stronger, more saturated shade of its own colour. */
const GRADE_DEEP: Record<string, string> = {
  A: "#5fa651",
  B: "#7d80d8",
  C: "#cfa51f",
  D: "#d97a2a",
  F: "#d5503f",
};
export function gradeDeep(grade: string | null | undefined): string | undefined {
  return GRADE_TINTS ? GRADE_DEEP[letters(grade)[0]] : undefined;
}
