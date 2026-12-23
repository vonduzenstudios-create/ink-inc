import { APPLE, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';
import { clouds } from './parts.js';
import { bricks, cracker, domino, dominoes, heap, rocket } from './toys.js';

const FLOOR = -5;
const GAP = { left: 27, right: 35 };
const ROW = dominoes(13.5, 5, { first: 2.4, way: 1, density: 45, thick: 0.15 });
const JAR = { left: 38.5, right: 47, high: 9.6, low: 7, thick: 0.6, top: 12.6 };
const HIGH = 1.2; // of everything past the pit, so that the gumballs stay in there
const PIT = { left: 53, right: 60.5, floor: -3.2 };
const WALLS = [73, 79.5];
const ROOF = HIGH + 4.4;
const COLORS = [APPLE, 0x4f8fd8, 0xf2b632, 0x4fae4a, 0xff8fc0];

/** The big show: a rocket starts a row of dominoes, a flood of gumballs fills a pit, and then fireworks. */
export const grandFinale = {
  id: 'grand-finale',
  name: 'Grand Finale',
  hint: ['A rocket, dominoes, a tub of gumballs and a lot of fireworks. Somebody has to start it all.', 'Draw a fuse from the fire to the rocket. Then erase the purple wall that holds the gumballs. Then draw one more fuse, and stay well back.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 91, y: HIGH },
  ink: { black: 60, whiteout: 12 },
  par: 24,
  brushes: ['fineTip', 'pen'],
  time: 150,
  bounds: { left: -2, right: 104, bottom: FLOOR - 1, top: 19 },
  bookmarks: [{ x: 37, y: 0 }, { x: 62, y: HIGH }],
  fires: [{ x: 5.5, y: 0, w: 1.5 }, { x: 65.5, y: HIGH, w: 1.5 }],
  solids: [
    {
      color: GRASS,
      points: land([
        [-1, 0], [GAP.left - 0.3, 0], [GAP.left - 0.3, 0.4], [GAP.left, 0.4], [GAP.left, FLOOR], [GAP.right, FLOOR], [GAP.right, 0],
        [44, 0], [PIT.left, -1], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, HIGH], [103, HIGH],
      ], { sky: 28, bottom: -12 }),
    },
    { color: STONE, superglue: true, points: box(9.2, 0.9, 1.7, 0.4) },
    {
      color: STONE, superglue: true, permanent: true,
      points: [
        { x: JAR.left, y: JAR.high - JAR.thick }, { x: JAR.right, y: JAR.low - JAR.thick }, { x: JAR.right, y: JAR.low },
        { x: JAR.left + 0.6, y: JAR.high }, { x: JAR.left + 0.6, y: JAR.top + 1.5 }, { x: JAR.left, y: JAR.top + 1.5 },
      ],
    },
    { color: STONE, superglue: true, points: box(JAR.right, JAR.low - JAR.thick, 0.45, JAR.top - JAR.low + JAR.thick) },
    { color: STONE, superglue: true, points: box(WALLS[0] - 0.4, ROOF, WALLS[1] - WALLS[0] + 2.8, 0.6) },
  ],
  blocks: [
    rocket(10, 1.3 + 0.24, { h: 1.4, bang: 0.5, angle: -Math.PI / 2 }),
    ...ROW,
    domino(GAP.left - 1.35, 9.9, 12, 0.11, 25),
    ...WALLS.flatMap((x) => bricks(x, HIGH, 2, 6, { w: 1, h: 0.68, density: 85 })),
    cracker(70.2, HIGH, { h: 1, density: 150, color: COLORS[1] }),
    cracker(71.6, HIGH, { h: 1, bang: 2.4, color: COLORS[0] }),
    ...[75.8, 77, 78.2].map((x, i) => cracker(x, HIGH, { h: 0.9, bang: i === 2 ? 2.4 : 1.1, color: COLORS[i + 2] })),
    ...Array.from({ length: 6 }, (_, i) => rocket(73.2 + i * 1.5, ROOF + 1.31, { h: 1.4, bang: 1.5, color: COLORS[i % 5], angle: 0.12 * (2.5 - i) })),
  ],
  balls: heap(JAR.left + 0.7, JAR.high + 0.05, 8, 5, 0.48),
  thorns: [bed(GAP.left, GAP.right, FLOOR), bed(PIT.left, PIT.right, PIT.floor, 0.8)],
  clouds: clouds([4, 9, 1.2], [18, 12.5, 1.4], [33, 10.5, 1.1], [56, 11, 1.3], [68, 9, 1.1], [90, 9.5, 1.3]),
};
