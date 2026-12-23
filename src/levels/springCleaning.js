import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const FIRE = 8;
const HEAP = { left: 12, columns: 8, rows: 5, w: 2.2, h: 1.15 };
const RIGHT = HEAP.left + HEAP.columns * HEAP.w;
const ROOF = HEAP.rows * HEAP.h + 0.9;
const BROWN = 0xb8763a;
const DOOR = RIGHT + 6;

/** Junk to burn: a whole attic full of crates, stacked like bricks. */
const junk = Array.from({ length: HEAP.rows }, (_, row) =>
  Array.from({ length: HEAP.columns - (row % 2) }, (_, i) => ({
    x: HEAP.left + (i + 0.5 + (row % 2) / 2) * HEAP.w,
    y: HEAP.h * (row + 0.5) + 0.01 * (row + 1),
    w: HEAP.w - 0.12,
    h: HEAP.h,
    density: 60,
    color: (i + row) % 3 ? WOOD : BROWN,
    burns: true,
  }))).flat();

/** For the joy of it: an attic crammed with wood, and a match. Nothing here is hard, but all of it burns. */
export const springCleaning = {
  id: 'spring-cleaning',
  name: 'Spring Cleaning',
  hint: ['Somebody should really clean out this attic. There is a quick way.', 'Draw a line from the fire to the wood, and then stand well back.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: DOOR, y: 0 },
  ink: { black: 30 },
  par: 13,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: DOOR + 5, bottom: -2, top: 12 },
  fires: [{ x: FIRE, y: 0, w: 1.6 }],
  solids: [
    yard([[-1, 0], [DOOR + 4, 0]], 20),
    { color: STONE, superglue: true, points: box(HEAP.left - 0.4, ROOF, RIGHT + 0.4, 20) },
  ],
  blocks: junk,
  clouds: clouds([[4, 8, 1.3], [9, 5.4, 0.9], [DOOR, 7.6, 1.2]]),
};
