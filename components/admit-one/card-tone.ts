/**
 * What a rose card's top section says about it, site-wide.
 * considering: blue, films Rich has yet to see or is weighing. decided: gold, a Rich Picks winner is named on the card.
 * open: plain rose, everything else (nominees without a winner, other organizations' awards).
 */
export type CardTone = "considering" | "decided" | "open";

export const CARD_TONE: Record<CardTone, { card: string; top: string; hover: string; icon: "sky" | "settled" | "ink" }> = {
  considering: { card: "ring-2 ring-sky-400/70", top: "border-sky-700/40 bg-sky-300/35", hover: "hover:bg-sky-300/50", icon: "sky" },
  decided: { card: "ring-2 ring-primary", top: "border-[#8a6410]/50 bg-primary/40", hover: "hover:bg-primary/55", icon: "settled" },
  open: { card: "", top: "border-perforation", hover: "hover:bg-secondary", icon: "ink" },
};
