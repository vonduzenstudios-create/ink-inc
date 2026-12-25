import { APPLE, STONE } from '../art/palette.js';
import { box, clouds, glued, yard } from './shapes.js';
import { bricks, cracker, heap, rocket } from './toys.js';

const ROOF = { left: 5, right: 14, high: 9.6, low: 7.4, thick: 0.6, top: 13 };
const DISH = { x: 18.6, half: 3.3, floor: -2.3 };
const GATE = 25;
const WALL = { left: 37, right: 39, y: 5.2 };
const FIRE = 44;
const TREE = { x: 58, foot: 3, step: 2.1, tiers: [5, 4, 3, 2] };
const END = 71; // the brick wall
const RIGHT = 90;
const COLORS = [APPLE, 0x4f8fd8, 0xf2b632, 0x4fae4a, 0xff8fc0];
const SNOW = [0xffffff, 0xeaf3fb, 0xd9eaf7];
const SPACE = 1.7;

const poly = (...points) => points.map(([x, y]) => ({ x, y }));
const tierAt = (i) => TREE.foot + i * TREE.step;
const tier = (count, i) => glued(TREE.x - (count * SPACE) / 2, tierAt(i) - 0.35, TREE.x + (count * SPACE) / 2, tierAt(i));
const top = tierAt(TREE.tiers.length);

/** The very last one: an avalanche opens the gate, a trampoline goes over the wall, and then a whole Christmas tree of firecrackers. */
export const theBigNight = {
  id: 'the-big-night',
  name: 'The Big Night',
  hint: [
    'It is nearly midnight. Snow, a gate, a wall, and then the biggest Christmas tree of fireworks you have ever seen.',
    'Erase the purple wall that holds the snow, and let it fall on the scale. Tie a tight line between the two small blocks and bounce over the wall. Then lead a long line from the fire to the tree, and stay behind the fire.',
  ],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 84, y: 0 },
  ink: { black: 90, whiteout: 15 },
  par: 30,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 170,
  bounds: { left: -2, right: RIGHT + 1, bottom: DISH.floor - 1.5, top: 21 },
  holiday: { snow: 0.25, night: true, moon: { x: 28, y: 17.4, r: 1.6 }, lights: [[[GATE + 0.8, 8.4], [31, 7.4], [WALL.left, 9], [44, 7.6], [50, 9]]] },
  trees: [{ x: 78, y: 0, h: 6 }, { x: 87.4, y: 0, h: 7.4 }],
  bookmarks: [{ x: 28, y: 0 }, { x: 40.5, y: 0 }],
  fires: [{ x: FIRE, y: 0, w: 1.5 }],
  solids: [
    yard([[-1, 0], [DISH.x - DISH.half - 1.2, 0], [DISH.x - DISH.half, DISH.floor], [DISH.x + DISH.half, DISH.floor], [DISH.x + DISH.half, 0], [WALL.left, 0], [WALL.left, WALL.y], [WALL.right, WALL.y], [WALL.right, 0], [RIGHT, 0]], 30),
    { color: STONE, superglue: true, permanent: true, points: poly([ROOF.left, ROOF.high - ROOF.thick], [ROOF.right, ROOF.low - ROOF.thick], [ROOF.right, ROOF.low], [ROOF.left + 0.6, ROOF.high], [ROOF.left + 0.6, ROOF.top + 1], [ROOF.left, ROOF.top + 1]) },
    glued(ROOF.right, ROOF.low - ROOF.thick, ROOF.right + 0.45, ROOF.top),
    { color: STONE, superglue: true, permanent: true, points: box(GATE - 0.8, 2.8, GATE + 0.8, 30) },
    glued(30.2, 1.8, 30.6, 2.2),
    glued(35, 1.8, 35.4, 2.2),
    ...TREE.tiers.map(tier),
    { color: STONE, superglue: true, permanent: true, points: box(END - 0.2, 4.2, END + 2.2, 30) },
  ],
  scales: [{ x: DISH.x, y: DISH.floor, w: 5.4, needs: 110, lock: 'red', wire: [[DISH.x + 3, DISH.floor - 0.4], [GATE, DISH.floor - 0.4], [GATE, -0.2]] }],
  gates: [{ x: GATE, y: 0, h: 2.8, lock: 'red' }],
  blocks: [
    ...[0, 1, 2, 3, 4, 5].map((i) => cracker(53.5 + i * 1.8, 0, { h: 0.9, density: i ? 14 : 150, bang: 1.2, color: COLORS[i % 5] })),
    ...TREE.tiers.flatMap((count, i) => Array.from({ length: count }, (_, k) => cracker(TREE.x + (k - (count - 1) / 2) * SPACE, tierAt(i), { h: 0.85, bang: 1.2, color: COLORS[(i + k * 2) % 5] }))),
    rocket(TREE.x, top - TREE.step + 1.6, { h: 1.5, bang: 2.5, color: 0xf2b632 }),
    ...[0, 1, 2, 3].map((i) => cracker(64 + i * 1.7, 0, { h: 1, bang: i === 3 ? 2.6 : 1.4, color: COLORS[(i + 2) % 5] })),
    ...[0, 1, 2, 3].map((i) => rocket(64.9 + i * 1.7, 0.85, { h: 1.4, bang: 1.5, color: COLORS[i], angle: 0.1 * (1.5 - i) })),
    ...bricks(END, 0, 2, 6, { w: 1, h: 0.68, density: 85 }),
  ],
  balls: heap(ROOF.left + 0.7, ROOF.high + 0.05, 8, 3, 0.48, SNOW),
  clouds: clouds([[2, 11, 1], [21, 11.5, 1.2], [32, 10.5, 1.3], [45, 12, 1.3], [80, 11, 1.4]]),
};
