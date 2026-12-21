// How an award badge looks for each state. Only the look lives here: which badges show, their order,
// their labels and their popovers are unchanged (components/award-icons.tsx).
//
// States: won · won in another category ("slant") · nominated · nominated in another category ·
// shortlisted or considered (dashed, as Rich Picks marks things under consideration).
//
// Colours come from currentColor and the theme tokens, so a badge prints in ink on ticket stock
// and in rose on the oxblood page without separate rules.

export type BadgeVariant = "gilt" | "stamp" | "tab";
export type BadgeState = "won" | "wonOther" | "nom" | "nomOther" | "short";

/** The look in use across the site. Options are compared at /zz-badges while the redesign is local. */
export const BADGE_VARIANT: BadgeVariant = "gilt";

export function badgeState(status: string | null | undefined): BadgeState | null {
  if (!status) return null;
  if (status === "won") return "won";
  if (status === "won_slant") return "wonOther";
  if (status === "shortlisted" || status === "considered" || status === "considered_slant") return "short";
  if (status === "nominated_slant") return "nomOther";
  return "nom";
}

const mixCurrent = (pct: number) => `color-mix(in srgb, currentColor ${pct}%, transparent)`;

// size: compact on wide screens, a full touch target on phones (unchanged from the classic badge)
const SIZE = "inline-flex items-center justify-center h-4 px-1.5 text-[9px] leading-none max-sm:h-6 max-sm:px-1.5 max-sm:min-w-[2.25rem] touch-target";

// a ticket tab: semicircle punches at both ends
const TAB_MASK = "radial-gradient(circle at 0 50%, transparent 2.5px, #000 3px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 50%, transparent 2.5px, #000 3px) right / 51% 100% no-repeat";

export function badgeLook(state: BadgeState, variant: BadgeVariant = BADGE_VARIANT): { className: string; style: React.CSSProperties } {
  if (variant === "stamp") {
    // Rubber stamp: square corners, a heavier rule, winners printed solid
    const base = `${SIZE} rounded-[2px] font-semibold tracking-[0.06em]`;
    switch (state) {
      case "won": return { className: base, style: { background: "var(--primary)", color: "var(--ink)", boxShadow: "inset 0 0 0 1.5px var(--ink)" } };
      case "wonOther": return { className: base, style: { background: "var(--rose-gold)", color: "var(--ink)", boxShadow: `inset 0 0 0 1.5px ${mixCurrent(55)}` } };
      case "nom": return { className: base, style: { boxShadow: "inset 0 0 0 1.5px currentColor" } };
      case "nomOther": return { className: base, style: { boxShadow: `inset 0 0 0 1.5px ${mixCurrent(35)}`, color: mixCurrent(50) } };
      case "short": return { className: `${base} border-[1.5px] border-dashed`, style: { borderColor: mixCurrent(55), color: mixCurrent(70) } };
    }
  }
  if (variant === "tab") {
    // Ticket tab: a small filled ticket with punched ends
    const base = `${SIZE} px-2 font-semibold`;
    const tab = { mask: TAB_MASK, WebkitMask: TAB_MASK } as React.CSSProperties;
    switch (state) {
      case "won": return { className: base, style: { ...tab, background: "var(--primary)", color: "var(--ink)" } };
      case "wonOther": return { className: base, style: { ...tab, background: "var(--rose-gold)", color: "var(--ink)" } };
      case "nom": return { className: base, style: { ...tab, background: mixCurrent(16) } };
      case "nomOther": return { className: base, style: { ...tab, background: mixCurrent(7), color: mixCurrent(50) } };
      case "short": return { className: `${base} rounded-[3px] border border-dashed`, style: { borderColor: mixCurrent(50), color: mixCurrent(70) } };
    }
  }
  // Gilt (default): gold for a win, a fine ink rule for a nomination; quieter for another category
  const base = `${SIZE} rounded-[3px] font-semibold tracking-[0.02em]`;
  switch (state) {
    case "won": return { className: `${base} shadow-sm`, style: { background: "var(--primary)", color: "var(--ink)" } };
    case "wonOther": return { className: base, style: { background: "var(--rose-gold)", color: "var(--ink)" } };
    case "nom": return { className: `${base} border`, style: { borderColor: mixCurrent(60) } };
    case "nomOther": return { className: `${base} border`, style: { borderColor: mixCurrent(28), color: mixCurrent(48) } };
    case "short": return { className: `${base} border border-dashed`, style: { borderColor: mixCurrent(50), color: mixCurrent(70) } };
  }
}
