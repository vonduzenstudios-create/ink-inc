import { bed } from '../land.js';
import { EARTH, SPRING, layer, stuck } from './garden.js';

const THICK = 2.6; // of the earth between two rooms
const A = -7.6; // the floor of the upper rooms
const B = -17.2; // and of the lower ones
const [L, M, R] = [[0, 12], [13, 25], [26, 38]]; // the rooms from left to right
const pair = (color, a, b) => ({ color, a, b });
const [PINK, BLUE, YELLOW, GREEN, PURPLE, ORANGE, RED] = [0xff8fc0, 0x4f8fd8, 0xf2b632, 0x4fae4a, 0xb06fd8, 0xf0843a, 0xe5484d];
const WALL = 4.75; // too high for a jump from the floor, but not for one who bounces

/** A warren of six rooms under a garden. The signs say which holes belong together, and whoever keeps still bounces higher each time. */
export const downTheRabbitHole = {
  id: 'down-the-rabbit-hole',
  name: 'Down the Rabbit Hole',
  hint: ['Follow the rabbit. Each hole leads to the one with the same egg on its sign, and there are five eggs down there.', 'Drop into a hole and let go of the keys: you bounce back and forth between its two ends, higher each time. That gets you to high places.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 35, y: 0 },
  ink: {},
  par: 1,
  brushes: [],
  time: 120,
  bounds: { left: -1.5, right: 39.5, bottom: B - 2.2, top: 9 },
  theme: { ...SPRING, trees: [{ x: 13.5, y: 0, size: 1.3 }, { x: 24, y: 0, size: 1.5 }], burrows: [[A, -THICK], [B, A - THICK]].flatMap(([y, top]) => [L, M, R].map(([left, right]) => ({ x: left, y, w: right - left, h: top - y }))) },
  solids: [
    layer(0, 38, 0, -THICK, [8, 29], 0x4fae4a),
    layer(0, 38, A, A - THICK, [3.5, 9.5, 19, 28.5, 35]),
    layer(0, 38, B, B - 8, [3.5, 10, 15.2, 19, 22.8, 28.5, 35]),
    stuck(-8, B - 8, 0, 20, { color: EARTH }),
    stuck(38, B - 8, 46, 20, { color: EARTH }),
    ...[L[1], M[1]].flatMap((x) => [stuck(x, A, x + 1, -THICK, { color: EARTH }), stuck(x, B, x + 1, A - THICK, { color: EARTH })]),
    stuck(18, 0, 20, 20, { color: 0x3f9360 }), // a hedge between the start and the exit
    stuck(M[1] - 3, A, M[1], A + 3, { color: EARTH }),
    stuck(R[0] + 4.6, A + 0.82, R[0] + 7.2, -THICK, { color: EARTH }),
    stuck(R[0] + 4.7, B, R[0] + 6.7, B + WALL, { color: EARTH }),
  ],
  burrows: [
    pair(PINK, { x: 8, y: 0 }, { x: 3.5, y: A }),
    pair(BLUE, { x: 9.5, y: A }, { x: 15.2, y: B }),
    pair(YELLOW, { x: 19, y: B }, { x: 28.5, y: A }),
    pair(GREEN, { x: 22.8, y: B }, { x: 10, y: B }),
    pair(PURPLE, { x: 3.5, y: B }, { x: 19, y: A }),
    pair(ORANGE, { x: 35, y: A }, { x: 28.5, y: B }),
    pair(RED, { x: 35, y: B }, { x: 29, y: 0 }),
  ],
  eggs: [
    { x: 3.5, y: A + 4.3 },
    { x: 6.75, y: B + 2 },
    { x: M[1] - 1, y: A + 3.42 },
    { x: R[0] + 5.9, y: A + 0.4 },
    { x: R[0] + 5.7, y: B + WALL + 0.42 },
  ],
  thorns: [bed(5.4, 8.1, B, 0.7)],
  rabbits: [{ path: [[5.5, 0], [8, 0], [8, -1.6]] }, { path: [[17.2, B], [19, B], [19, B - 1.6]] }],
};
