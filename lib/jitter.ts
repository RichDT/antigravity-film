// The small misalignments of things set by hand: notes typed on a ticket, grades stamped on it.

/** A number from -1 to 1 that looks random but never changes for a film, so each card keeps its own (`n` picks which one). */
export function jitter(seed: number, n: number) {
  let h = Math.imul(seed ^ (n * 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0xffffffff * 2 - 1;
}
/** The same, but never close to 0: a near miss that always misses a little. */
export const miss = (seed: number, n: number) => { const j = jitter(seed, n); return Math.sign(j || 1) * (0.35 + 0.65 * Math.abs(j)); };
