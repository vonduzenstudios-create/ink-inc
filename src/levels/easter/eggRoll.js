import { clouds } from '../parts.js';
import { SPRING, egg, meadow, stuck } from './garden.js';

const W = 9;
const STEP = 1.12; // from one shelf down to the next, which an egg can just stand
const DOOR = 1.35; // how wide the way down at the end of each is
const TOP = 8.3;
const ROWS = 6;
const NEST = { x: 1.7, w: 2.6 };

const shelves = Array.from({ length: ROWS }, (_, i) => {
  const y = TOP - i * STEP;
  return i % 2 ? stuck(DOOR, y - 0.2, W, y) : stuck(0, y - 0.2, W - DOOR, y);
});

/** Two raw eggs on a tray of shelves. Tip the page to roll them down, but not so far that they crash into the wall. */
export const eggRoll = {
  id: 'egg-roll',
  name: 'Egg Roll',
  hint: ['Two raw eggs, six shelves and one basket. Tip the page with Q and E, but gently.', 'Hold E or Q only until the eggs start to roll, and then let go or tip the other way, so that they arrive slowly.'],
  spawn: { x: 12, y: 0.85 },
  exit: { x: 16, y: 0 },
  ink: {},
  par: 1,
  brushes: [],
  tilt: true,
  time: 130,
  bounds: { left: -2.5, right: 20.5, bottom: -2, top: 13 },
  theme: { ...SPRING, bare: true, trees: [{ x: 14, y: 0, size: 1.4 }] },
  solids: [
    meadow([[-1.4, 0], [19, 0]], { sky: 24 }),
    stuck(-0.6, 0, 0, TOP + 2),
    stuck(W, 0, W + 0.6, TOP + 2),
    ...shelves,
  ],
  apples: [egg(1.4, TOP, { r: 0.31, fragile: true, color: 0x6db6ea }), egg(4.4, TOP, { r: 0.31, fragile: true, color: 0xff8fc0 })],
  basket: { x: NEST.x, y: 0, w: NEST.w, h: 0.9 },
  clouds: clouds([14.5, 8.4, 1.1]),
};
