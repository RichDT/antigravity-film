/**
 * Star ratings → Rich's letter grades for imports. The default leans lower than a straight mapping on purpose:
 * star-rating sites run generous, so 5 stars is an A, not an A+. Members can adjust every step before importing.
 * 1–10 scales are halved into stars first (an IMDb 9 is 4½ stars).
 */
export const STAR_STEPS = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5] as const;

export const DEFAULT_STAR_GRADES: Record<string, string> = {
  '5': 'A', '4.5': 'A-//B+', '4': 'B', '3.5': 'B-//C+', '3': 'C',
  '2.5': 'C-//D+', '2': 'D', '1.5': 'D-//F+', '1': 'F', '0.5': 'F-',
};

/** Every grade a member may hold (mirrors GRADE_SCALE in lib/community.ts, which is client-only). */
const WHOLE = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F+', 'F', 'F-'];
export const MEMBER_GRADES: readonly string[] = WHOLE.flatMap((g, i) => (i < WHOLE.length - 1 ? [g, `${g}//${WHOLE[i + 1]}`] : [g]));

export const starLabel = (s: number) => `${'★'.repeat(Math.floor(s))}${s % 1 ? '½' : ''}`;
