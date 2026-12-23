import { APPLE, GRASS, STONE } from '../art/palette.js';
import { box, land } from './land.js';
import { clouds } from './parts.js';
import { bricks, cracker, rocket } from './toys.js';

const STEP = 9.5;
const HIGH = 2.4; // of everything past the step
const WALLS = [20, 27, 34];
const ROOF = HIGH + 4.2;
const BIG = 2.4; // the bang of the last one before a wall, which has to light those behind it
const COLORS = [APPLE, 0x4f8fd8, 0xf2b632, 0x4fae4a, 0xff8fc0];

/** Three brick walls with firecrackers between them, and rockets on the roof. All it needs is a long fuse. */
export const fireworks = {
  id: 'fireworks',
  name: 'Fireworks',
  hint: ['Three brick walls, and a lot of firecrackers. A drawn line burns like a fuse. Keep your distance!', 'Draw a long line from the fire to the first firecracker, and stay down here. The rest goes off by itself.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 47, y: HIGH },
  ink: { black: 60 },
  par: 20,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 75,
  bounds: { left: -2, right: 63, bottom: -2, top: 20 },
  fires: [{ x: 6, y: 0, w: 1.6 }],
  solids: [
    { color: GRASS, points: land([[-1, 0], [STEP, 0], [STEP, HIGH], [62, HIGH]], { sky: 30, bottom: -9 }) },
    { color: STONE, superglue: true, points: box(WALLS[0] - 0.4, ROOF, WALLS[2] - WALLS[0] + 2.8, 0.6) },
  ],
  blocks: [
    ...WALLS.flatMap((x) => bricks(x, HIGH, 2, 6, { w: 1, h: 0.66, density: 85 })),
    ...[13.8, 15.8, 18].map((x, i) => cracker(x, HIGH, { color: COLORS[i], h: 1, bang: i === 2 ? BIG : 1, density: i ? 14 : 150 })),
    ...WALLS.slice(0, 2).flatMap((x, k) => [0, 1, 2, 3].map((i) => cracker(x + 2.6 + i * 1.1, HIGH, { color: COLORS[(i + k * 2 + 2) % 5], h: 0.8 + 0.12 * (i % 2), bang: i === 3 ? BIG : 1.1 }))),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => rocket(20.4 + i * 2.2, ROOF + 0.6 + 0.7, { color: COLORS[i % 5], bang: 1.3, h: 1.4 })),
  ],
  clouds: clouds([5, 9, 1.2], [17, 13, 1.1], [44, 9.5, 1.3]),
};
