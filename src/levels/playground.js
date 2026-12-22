import { CLOUD, GRASS, STEEL, STONE, WOOD } from '../art/palette.js';

const box = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];

/**
 * A test area, not one of the real levels. Metres; outlines run counter-clockwise.
 * Left to right: a loose sheet of paper that can burn, crates, a fire, 3 m ledge, wall-jump shaft, open floor,
 * 30° slope, wide gap with a pillar, a seesaw, a long hill with a boulder on it, a windy pond, and a shore with
 * steel things for magnets: a ruler over a pit, a box on a shelf, and a wall that is too high to jump.
 */
export const playground = {
  id: 'playground',
  name: 'Playground',
  hint: 'A place to try things out.',
  spawn: { x: 2, y: 1 },
  ink: { black: Infinity, helium: Infinity, glue: Infinity, whiteout: Infinity, watercolor: Infinity, magnet: Infinity },
  brushes: ['fineTip', 'pen', 'marker'],
  tilt: { optional: true }, // off until the switch in the corner turns it on
  bounds: { left: -61, right: 146, bottom: -8, top: 16 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -65, y: -12 },
        { x: 150, y: -12 },
        { x: 150, y: 20 },
        { x: 145, y: 20 },
        { x: 145, y: 3.6 },
        { x: 137, y: 3.6 },
        { x: 137, y: -2 },
        { x: 122, y: -2 },
        { x: 122, y: -9 },
        { x: 110, y: -9 },
        { x: 110, y: -2 },
        { x: 97, y: -2 },
        { x: 93, y: -6 },
        { x: 64, y: -6.5 },
        { x: 58, y: -2 },
        { x: 48, y: -2 },
        { x: 30, y: 3 },
        { x: 24, y: 3 },
        { x: 24, y: -5 },
        { x: 14, y: -5 },
        { x: 14, y: 3 },
        { x: 6 + 3 / Math.tan(Math.PI / 6), y: 3 },
        { x: 6, y: 0 },
        { x: -10, y: 0 },
        { x: -10, y: 3 },
        { x: -15, y: 3 },
        { x: -15, y: 0 },
        { x: -60, y: 0 },
        { x: -60, y: 20 },
        { x: -65, y: 20 },
      ],
    },
    { color: STONE, superglue: true, points: box(-6.2, 2.4, 0.8, 6) },
    { color: STONE, superglue: true, points: box(-2.4, 2.4, 0.8, 6) },
    { color: STONE, points: box(18.4, -5, 1.2, 7.5) },
    { color: STONE, points: box(34.9, 0.9, 0.7, 1.7) },
    // A metal ruler over a pit, and one that stands against the wall at the end.
    { color: STEEL, steel: true, superglue: true, points: box(107.5, 1.4, 17, 1.1) },
    { color: STEEL, steel: true, points: box(136.2, -2, 0.8, 5.6) },
    { color: STONE, superglue: true, points: box(127.4, 1.8, 3.4, 0.6) },
  ],
  crates: [
    { x: -27.5, y: 0.5, size: 1, color: WOOD },
    { x: -26.4, y: 0.5, size: 1, color: WOOD },
    { x: -27, y: 1.5, size: 1, color: WOOD },
    { x: 4.4, y: 0.5, size: 1, color: WOOD },
    { x: 4.4, y: 1.5, size: 1, color: WOOD },
    { x: 28.7, y: 4.1, size: 1.2, color: WOOD },
    { x: 102, y: -1.5, size: 1, color: STEEL, steel: true },
    { x: 129.3, y: 2.9, size: 1, color: STEEL, steel: true },
  ],
  // Whatever is drawn into the fire burns, and can carry it over to the crates and the sheet of paper.
  fires: [{ x: -21.5, y: 0, w: 1.3 }],
  paper: { x: -57, y: 0, w: 22, h: 12, speed: 0.6 },
  // Held up by a post, which correction fluid can take away. Then it rolls down the hill at the player.
  boulders: [{ x: 33.72, y: 3.52, r: 1.5, color: STONE }],
  // The crate holds it down. A bucket of water on the other end lifts it.
  seesaws: [{ x: 27, y: 3, height: 0.9, left: 2.3, right: 2.3 }],
  // A windy pond past the hill, to float and sail things on.
  water: [{ x: 58, y: -2.5, w: 38.5, current: -0.5 }],
  winds: [{ x: 56, y: -2.5, w: 42, h: 11, vx: 11, gust: 0.25, shelter: 0.5 }],
  clouds: [
    { x: -24, y: 9, scale: 1.2 },
    { x: -9, y: 10.5, scale: 1.1 },
    { x: 3, y: 9, scale: 1.4 },
    { x: 15, y: 11, scale: 1 },
    { x: 27, y: 9.5, scale: 1.5 },
    { x: 41, y: 8, scale: 1.2 },
    { x: 52, y: 11, scale: 1 },
    { x: 68, y: 10, scale: 1.3 },
    { x: 84, y: 11.5, scale: 1.1 },
    { x: 101, y: 9, scale: 1.4 },
    { x: 117, y: 11, scale: 1.1 },
    { x: 133, y: 9.5, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
