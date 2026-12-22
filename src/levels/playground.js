import { APPLE, CLOUD, DOOR, GRASS, STEEL, STONE, WOOD } from '../art/palette.js';

const box = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];

const BLUE = 0x4f8fd8;
const PURPLE = 0x9a8fd0;
const SEESAW = -34.5;
const ROCK = { x: SEESAW - 2.1, y: 6.4 };
const HOOP = { x: -28.5, y: 4.2 };

/** Cans stacked up to a point: each row has one less than the row below it. */
const cans = (x, y, rows, w = 0.6, h = 0.95) =>
  Array.from({ length: rows }, (_, row) =>
    Array.from({ length: rows - row }, (_, i) => ({
      x: x + (i - (rows - row - 1) / 2) * (w + 0.16), y: y + (row + 0.5) * h, w, h, density: 6, color: [APPLE, BLUE, GRASS][(row + i) % 3], can: true,
    }))).flat();

/** Dominoes that get taller from right to left, so a nudge to the smallest one brings down the largest. */
const dominoes = (x, count) => {
  let at = x;
  return Array.from({ length: count }, (_, i) => {
    const h = 1.1 * 1.13 ** i;
    const w = h * 0.2;
    const domino = { x: at, y: h / 2, w, h, density: 26, color: [DOOR, BLUE, APPLE, GRASS, PURPLE][i % 5], pips: [(i * 5 + 1) % 7, (i * 3 + 4) % 7] };
    at -= h * 0.55;
    return domino;
  });
};

/** A tower of toy bricks, two flat ones across every pair that stands. */
const tower = (x, floors) =>
  Array.from({ length: floors }, (_, i) => [
    { x: x - 0.7, y: i * 1.3 + 0.5, w: 0.5, h: 1, density: 24, color: APPLE, burns: true },
    { x: x + 0.7, y: i * 1.3 + 0.5, w: 0.5, h: 1, density: 24, color: BLUE, burns: true },
    { x, y: i * 1.3 + 1.15, w: 2.1, h: 0.3, density: 24, color: DOOR, burns: true },
  ]).flat();

/**
 * A test area, not one of the real levels. Metres; outlines run counter-clockwise.
 * Left to right: a loose sheet of paper that can burn, crates, a fire, 3 m ledge, then the toys: a draught
 * between two walls with a beach ball in it, a tower of bricks and a wrecking ball, a swing, dominoes, a seesaw with
 * a rock over it, a basket and apples, planks, cans to bowl over, and balls. The start is to the right of
 * those, with a wall-jump shaft, open floor,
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
  bounds: { left: -131, right: 146, bottom: -8, top: 16 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -135, y: -12 },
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
        { x: -80, y: 0 },
        { x: -80, y: 3 },
        { x: -85, y: 3 },
        { x: -85, y: 0 },
        { x: -130, y: 0 },
        { x: -130, y: 20 },
        { x: -135, y: 20 },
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
    // Two walls with a draught between them, open at the bottom.
    { color: STONE, superglue: true, points: box(-76, 2.4, 0.7, 6.4) },
    { color: STONE, superglue: true, points: box(-71.8, 2.4, 0.7, 6.4) },
    // What the wrecking ball leans on, until it is pushed off or this is erased.
    { color: STONE, superglue: true, points: box(-56.2, 2.09, 1.7, 0.6) },
    // A tray with a rock on it, over the high end of the seesaw. Without its floor the rock comes down.
    {
      color: STONE,
      superglue: true,
      points: [
        { x: ROCK.x - 1.3, y: ROCK.y - 0.5 }, { x: ROCK.x + 1.3, y: ROCK.y - 0.5 }, { x: ROCK.x + 1.3, y: ROCK.y + 0.6 },
        { x: ROCK.x + 0.9, y: ROCK.y + 0.6 }, { x: ROCK.x + 0.9, y: ROCK.y }, { x: ROCK.x - 0.9, y: ROCK.y },
        { x: ROCK.x - 0.9, y: ROCK.y + 0.6 }, { x: ROCK.x - 1.3, y: ROCK.y + 0.6 },
      ],
    },
    { color: STONE, superglue: true, points: box(HOOP.x - 2.2, HOOP.y - 0.6, 4.4, 0.6) },
  ],
  blocks: [
    ...cans(-20, 0, 4),
    ...dominoes(-39.6, 9),
    ...tower(-63.6, 4),
    // Loose planks to build with. They burn.
    ...[0, 1, 2, 3].map((i) => ({ x: -26.1 + (i % 2) * 0.15, y: 0.15 + i * 0.3, w: 3, h: 0.3, density: 24, color: WOOD, burns: true })),
  ],
  apples: [{ x: -30.6, y: 0.5, r: 0.5 }, { x: -29.4, y: 0.4, r: 0.4 }],
  basket: { x: HOOP.x, y: HOOP.y, w: 2.2, h: 1.1 },
  balls: [
    { x: -8.6, y: 0.8, r: 0.8, kind: 'beach' },
    { x: -11.4, y: 0.4, r: 0.4, kind: 'rubber' },
    { x: -12.6, y: 0.55, r: 0.55, kind: 'rubber' },
    { x: -14.8, y: 0.6, r: 0.6, kind: 'bowling' },
    // This one starts the dominoes. Walking into them doesn't, because the player holds flat things steady.
    { x: -38.2, y: 0.7, r: 0.7, kind: 'rubber' },
    { x: -73.55, y: 5, r: 0.8, kind: 'beach' },
  ],
  swings: [
    { x: -50.6, y: 6.6, length: 5.4, seat: 2.4 },
    { x: -60, y: 9, length: 7.2, r: 0.9, angle: 0.72 },
  ],
  pinwheels: [{ x: -73.55, y: 12, r: 1.7 }, { x: 99.5, y: 1.4, r: 1.7 }],
  crates: [
    { x: -97.5, y: 0.5, size: 1, color: WOOD },
    { x: -96.4, y: 0.5, size: 1, color: WOOD },
    { x: -97, y: 1.5, size: 1, color: WOOD },
    { x: 4.4, y: 0.5, size: 1, color: WOOD },
    { x: 4.4, y: 1.5, size: 1, color: WOOD },
    { x: SEESAW + 2.2, y: 0.8, size: 0.8, color: WOOD },
    { x: 28.7, y: 4.1, size: 1.2, color: WOOD },
    { x: 102, y: -1.5, size: 1, color: STEEL, steel: true },
    { x: 129.3, y: 2.9, size: 1, color: STEEL, steel: true },
  ],
  // Whatever is drawn into the fire burns, and can carry it over to the crates and the sheet of paper.
  fires: [{ x: -91.5, y: 0, w: 1.3 }],
  paper: { x: -127, y: 0, w: 22, h: 12, speed: 0.6 },
  // Held up by a post, which correction fluid can take away. Then it rolls down the hill at the player.
  boulders: [{ x: 33.72, y: 3.52, r: 1.5, color: STONE }, { x: ROCK.x, y: ROCK.y + 0.8, r: 0.8, color: STONE }],
  // The crate holds the first one down. A bucket of water on the other end lifts it. The rock comes down on the second.
  seesaws: [{ x: 27, y: 3, height: 0.9, left: 2.3, right: 2.3 }, { x: SEESAW, y: 0, height: 0.9, left: 2.6, right: 2.8 }],
  // A windy pond past the hill, to float and sail things on.
  water: [{ x: 58, y: -2.5, w: 38.5, current: -0.5 }],
  winds: [
    { x: 56, y: -2.5, w: 48, h: 11, vx: 11, gust: 0.25, shelter: 0.5 },
    { x: -75.3, y: 0, w: 3.5, h: 13.5, vy: 28, gust: 0.15 },
  ],
  clouds: [
    { x: -116, y: 9.5, scale: 1.3 },
    { x: -94, y: 9, scale: 1.2 },
    { x: -82, y: 11.5, scale: 1 },
    { x: -47, y: 11.5, scale: 1.4 },
    { x: -37, y: 9.5, scale: 1 },
    { x: -21, y: 11, scale: 1.3 },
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
