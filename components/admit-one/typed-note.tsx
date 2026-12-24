// Rich's notes look typed onto the printed card: a typewriter's face in ribbon black, then marked and signed in blue pen.
// Shared by the homepage tickets and the Share cards.
import { Courier_Prime, Nothing_You_Could_Do } from "next/font/google";
import { jitter } from "@/lib/jitter";

export const typewriter = Courier_Prime({ weight: "400", subsets: ["latin", "latin-ext"], preload: false });
export const pen = Nothing_You_Could_Do({ weight: "400", subsets: ["latin"], preload: false });
export const RIBBON = "#2c2b33", PEN = "#1f3f95";

/** Set by hand: up to `x` and `y` px off its place, and `deg` degrees off level. */
export const setByHand = (filmId: number, n: number, x: number, y: number, deg: number): React.CSSProperties =>
  ({ transform: `translate(${(jitter(filmId, n) * x).toFixed(1)}px, ${(jitter(filmId, n + 1) * y).toFixed(1)}px) rotate(${(jitter(filmId, n + 2) * deg).toFixed(2)}deg)` });

/** The pen stroke down the margin of a note. `scales`: its thickness grows and shrinks with the card (the Share card's preview). */
export function PenStroke({ filmId, className = "", style, scales }: { filmId: number; className?: string; style?: React.CSSProperties; scales?: boolean }) {
  const bow = jitter(filmId, 11) * 2.5, lean = jitter(filmId, 12) * 2;
  return (
    <svg aria-hidden viewBox="0 0 10 100" preserveAspectRatio="none" className={`absolute inset-y-0 h-full overflow-visible ${className}`} style={style}>
      <path d={`M${7 + lean} -1 C${3 + bow} 16 ${5.5 - bow} 34 ${3.5 + bow / 2} 52 S${2 - bow / 2} 84 ${6 - lean} 100`} fill="none" stroke={PEN} strokeWidth="2.1" strokeLinecap="round" vectorEffect={scales ? undefined : "non-scaling-stroke"} />
    </svg>
  );
}
