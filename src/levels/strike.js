import { APPLE, DOOR, GRASS, STONE } from '../art/palette.js';
import { box, clouds, thornsBetween } from './parts.js';

const HIGH = 6;
const HILL = 1; // a run-up, so that the rock gets over the end of a drawn line
const NEAR = 9;
const FAR = 20;
const FLOOR = -5;
const STACK = 27.3;
const HOLE = { left: 28, right: 32, floor: -3.2 };
const ROCK = 1.1;
const BOOK = { w: 2, h: 0.8 };

/** Books block the way, too heavy to push. A rock that rolls down a long ramp knocks them into the hole behind. */
export const strike = {
  id: 'strike',
  name: 'Strike',
  hint: ['The books are too heavy to push. That rock would shift them, if it came down fast.', 'Draw a marker ramp from the ledge down to the ground before the books. Push the rock onto it and wait for the crash.'],
  spawn: { x: 1.5, y: HIGH + HILL + 0.85 },
  exit: { x: HOLE.right + 5, y: 0 },
  ink: { black: 180 },
  par: 60,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: HOLE.right + 10, bottom: FLOOR - 1, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: HOLE.right + 17, y: -12 },
        { x: HOLE.right + 17, y: 20 },
        { x: HOLE.right + 9, y: 20 },
        { x: HOLE.right + 9, y: 0 },
        { x: HOLE.right, y: 0 },
        { x: HOLE.right, y: HOLE.floor },
        { x: HOLE.left, y: HOLE.floor },
        { x: HOLE.left, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: HIGH },
        { x: NEAR - 1.6, y: HIGH },
        { x: NEAR - 4.2, y: HIGH + HILL },
        { x: -1, y: HIGH + HILL },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
    { color: STONE, superglue: true, points: box(STACK - 1.3, 2.62, STACK + 1, 20) },
  ],
  boulders: [{ x: 4, y: HIGH + HILL + ROCK, r: ROCK, color: STONE }],
  blocks: [0, 1, 2].map((i) => ({ x: STACK + (i % 2) * 0.08, y: (i + 0.5) * BOOK.h, ...BOOK, density: 100, color: [APPLE, 0x4f8fd8, DOOR][i], book: true })),
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([3.5, 11.6, 1.2], [15, 10.6, 1.4], [35, 8.4, 1.1]),
};
