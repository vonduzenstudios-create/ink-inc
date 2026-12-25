import { STONE } from '../../art/palette.js';
import { glued, yard } from '../shapes.js';
import { outside, PUMPKIN } from './look.js';

const FENCE = 0.8;
const ROOF = { y: 7, right: 13 };
const ONE = { x: 19.5, y: 5, w: 10, h: 4, to: 67 };
const TOP = ONE.y + ONE.h / 2 - 0.35; // where the feet of a rider are
const TWO = { x: 82, y: 7, w: 9, h: 5, to: 116 };
const HIGH = TWO.y + TWO.h / 2 - 0.35;
const END = 124;
const duck = (x, top, w = 2.4) => glued(x, top + 1.05, x + w, top + 9);
const hop = (x, top) => glued(x, top + 0.5, x + 0.8, top + 1.4);

/** Two giant balloons that fly down the street of the parade, with things in the way of whoever rides on them. */
export const paradeDay = {
  id: 'parade-day',
  name: 'Parade Day',
  hint: ['The turkey balloon is tied up. With the red key it flies off as soon as you stand on it.', 'Duck under signs and jump over bars. The wall of purple stone needs a hole, as high as you are. At the end of the first ride, leap to the pumpkin.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: END + 5, y: 6 },
  ink: { whiteout: 24 },
  par: 9,
  brushes: [],
  time: 100,
  bounds: { left: -2, right: END + 10, bottom: -2, top: 21 },
  solids: [
    yard([[-1, 0], [4, 0], [4, 2.4], [7, 2.4], [7, 4.8], [10, 4.8], [10, ROOF.y], [ROOF.right, ROOF.y], [ROOF.right, 0], [END, 0], [END, 6], [END + 9, 6]], 30),
    duck(33, TOP), hop(41, TOP),
    { color: STONE, superglue: true, points: glued(53, TOP + 0.35, 54.2, 30).points },
    duck(94, HIGH), hop(101, HIGH), duck(107, HIGH, 3.4),
  ],
  keys: [{ x: 1, y: 5.6, lock: 'red' }],
  blocks: [
    { ...ONE, density: 3, color: 0xb5703c, parade: 'turkey', speed: 4, tie: [15.4, 0], lock: 'red' },
    { ...TWO, density: 3, color: PUMPKIN, parade: 'pumpkin', speed: 4, tie: [79, 0] },
  ],
  thorns: [{ points: [{ x: ROOF.right + 0.1, y: 0 }, { x: END - 0.1, y: 0 }], height: FENCE }],
  ...outside([10, 15, 1.2], [28, 13, 1.5], [47, 16, 1.2], [66, 14, 1.4], [84, 17, 1.2], [104, 16, 1.4], [120, 14, 1.1]),
};
