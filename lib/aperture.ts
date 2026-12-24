// The camera aperture cut into the grade stamps: six curved blades around an opening. A stamp has one face, evenly inked,
// that touches the paper or doesn't, so each print is a single flat colour and the paper does the shading. The art is
// public/textures/stamp-print-*.svg (opaque where the face prints), drawn by film-criticism/admit-one-design/grade-stamp/
// aperture_print.py on a field 250 wide, with the stamp's hexagon (100 wide) at its centre.
/** `carved`: fine lines cut from a solid face. `carved-open`: the opening cut away too. `raised`: only the lines print. */
export const APERTURES = ["carved", "carved-open", "raised"] as const;
export type ApertureName = (typeof APERTURES)[number];
/** The one in use. */
export const APERTURE: ApertureName = "carved";
export const apertureFile = (name: ApertureName) => `/textures/stamp-print-${name}.svg`;

/** The same blades with fewer lines, for a hexagon a few dozen pixels wide: the blades' edges, and the lines along them. */
export const SMALL_EDGES = "M73.2,67.1 64.3,74.0 55.4,81.0 47.4,86.8 39.3,91.6 30.6,95.5 21.4,98.5 11.8,100.6 1.7,101.8 -1.8,102.1M53.5,82.5 43.0,78.3 32.6,74.1 23.5,70.1 15.3,65.4 7.6,59.8 0.4,53.4 -1.9,51.0M30.3,73.1 28.7,62.0 27.2,50.8 26.1,41.0 26.0,31.5 27.0,22.1 29.0,12.6 32.0,3.2 34.1,-2.0M26.8,48.4 35.7,41.4 44.6,34.5 52.6,28.6 60.7,23.9 69.4,20.0 78.6,17.0 88.2,14.9 98.3,13.6 101.8,13.4M46.5,33.0 57.0,37.2 67.4,41.4 76.5,45.4 84.7,50.1 92.4,55.7 99.6,62.1 101.9,64.4M69.7,42.3 71.3,53.5 72.8,64.6 73.9,74.5 74.0,84.0 73.0,93.4 71.0,102.8 68.0,112.3 65.9,117.5";
export const SMALL_LINES = "M38.8,84.1 29.3,83.9 19.8,82.6 10.2,80.4 0.7,77.1 -1.5,76.2M45.1,81.1 36.0,78.6 27.1,75.1 18.6,70.6 10.3,65.2 2.3,58.8 -1.2,55.6M21.5,61.2 17.0,52.9 13.3,44.0 10.5,34.6 8.6,24.7 7.5,14.2 7.0,5.0 6.6,-2.0M27.4,65.2 25.0,56.0 23.6,46.6 23.1,37.0 23.7,27.1 25.2,16.9 27.6,7.0 30.0,-1.7M32.8,34.8 37.7,26.7 43.6,19.1 50.3,12.0 57.9,5.3 66.4,-0.8 68.3,-2.0M32.2,41.8 39.0,35.2 46.4,29.3 54.6,24.1 63.4,19.6 72.9,15.9 82.8,13.0 91.5,10.6 100.2,8.3 101.1,8.1M61.2,31.4 70.7,31.6 80.2,32.9 89.8,35.1 99.3,38.4 101.5,39.3M54.9,34.4 64.0,36.9 72.9,40.4 81.4,44.9 89.7,50.3 97.7,56.7 101.2,59.8M78.5,54.3 83.0,62.6 86.7,71.5 89.5,80.9 91.4,90.8 92.5,101.2 93.0,110.4 93.4,117.4M72.6,50.3 75.0,59.5 76.4,68.9 76.9,78.5 76.3,88.4 74.8,98.5 72.4,108.5 70.0,117.2M67.2,80.6 62.3,88.7 56.4,96.3 49.7,103.5 42.1,110.1 33.6,116.3 31.7,117.5M67.8,73.6 61.0,80.3 53.6,86.2 45.4,91.4 36.6,95.8 27.1,99.6 17.2,102.5 8.5,104.8 -0.2,107.2 -1.1,107.4";
