// The camera aperture engraved in the grade stamps: overlapping blades around an opening, drawn about the centre of a
// hexagon 100 wide. Everything is flat ink, laid on more or less thickly, as one inked stamp would print it.

type Shape = { blades: number; opening: number; turn: number; bend: number };
/** `blades` how many; `opening` its radius; `turn` in degrees; `bend` how far each blade's edge curves, in degrees. */
export const APERTURES = {
  straight: { blades: 6, opening: 25, turn: 10, bend: 0 },
  curved: { blades: 6, opening: 24, turn: 22, bend: 38 },
  eight: { blades: 8, opening: 25, turn: 8, bend: 40 },
} satisfies Record<string, Shape>;
export type ApertureName = keyof typeof APERTURES;
/** The one in use. */
export const APERTURE: ApertureName = "curved";

export type ApertureArt = { fills: { d: string; o: number }[]; edges: string };
const CX = 50, CY = 100 / Math.sqrt(3), RAD = Math.PI / 180;
const f = (n: number) => +n.toFixed(1);

function draw({ blades: n, opening: r, turn, bend }: Shape): ApertureArt {
  const step = 360 / n;
  const corner = (k: number) => [CX + r * Math.cos((turn + k * step) * RAD), CY + r * Math.sin((turn + k * step) * RAD)];
  // a blade's edge runs along one side of the opening and on past its corner, curving, to beyond any stamp's border
  const run = (k: number, swing = 0) => {
    const [x, y] = corner(k + 1), a = turn + k * step + 90 + step / 2 + swing;
    const go = ([px, py]: number[], deg: number, len: number) => [px + len * Math.cos(deg * RAD), py + len * Math.sin(deg * RAD)];
    const c = go([x, y], a, 32), e = go(c, a + bend, 36), z = go(e, a + bend, 300);
    return [[x, y], c, e, z].map((p) => p.map(f).join(","));
  };
  const out = ([p, c, e, z]: string[]) => `${p}Q${c} ${e}L${z}`;
  const back = ([p, c, e, z]: string[]) => `L${z}L${e}Q${c} ${p}`;
  const fills: ApertureArt["fills"] = [];
  for (let k = 0; k < n; k++) {
    // the blade itself, a little lighter or heavier as it faces the light, then the shadow of the blade lying over it
    fills.push({ d: `M${out(run(k))}${back(run(k + 1))}Z`, o: +(0.2 + 0.13 * Math.cos((turn + (k + 1) * step - 60) * RAD)).toFixed(2) });
    for (const share of [0.42, 0.2]) fills.push({ d: `M${out(run(k))}${back(run(k, step * share))}Z`, o: 0.24 });
  }
  const edges = Array.from({ length: n }, (_, k) => `M${corner(k).map(f).join(",")}L${out(run(k))}`).join("");
  return { fills, edges };
}

export const apertureArt = Object.fromEntries(Object.entries(APERTURES).map(([k, s]) => [k, draw(s)])) as Record<ApertureName, ApertureArt>;

/** The same art as a CSS mask, on a field wide enough for the low, wide stamps (500 x 200, the opening at its centre). */
export const apertureMask = (name: ApertureName) => {
  const { fills, edges } = apertureArt[name];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-200 ${f(CY - 100)} 500 200'>${fills.map((s) => `<path d='${s.d}' fill-opacity='${s.o}'/>`).join("")}<path d='${edges}' fill='none' stroke='black' stroke-width='1'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};
