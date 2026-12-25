import { STONE } from '../art/palette.js';
import { box, clouds, glued, thornsOn, yard } from './shapes.js';
import { domino } from './toys.js';

const HIGH = 6.4;
const SHELF = { left: 1.8, right: 8 };
const LOW = { left: 11.6, right: 16.6 }; // the lower slide, after the missing piece
const ROW = { first: 18.6, h: 1.9, grow: 1.16, thick: 0.15 };
const MISSING = 2;
const PERCH = { left: 28, right: 29.2, y: 2.9 };
const HUMP = { left: 28.6, y: 1.4 };
const ROCK = 0.9;
const PIT = { left: 34.6, right: 40, floor: -4.4 };
const DISH = { x: 45, half: 1.9, floor: -1.2 };
const GATE = 51;

let at = ROW.first;
const row = Array.from({ length: 6 }, (_, i) => {
  const h = ROW.h * ROW.grow ** i;
  const one = domino(at, h, i, ROW.thick, 45);
  at += h * 0.55;
  return one;
}).filter((_, i) => i !== MISSING);
row.at(-1).friction = 0.1; // or it would hold the rock instead of pushing it

/** A big machine that opens the gate, with three pieces missing: one of the slide, one of the dominoes and one of the road. */
export const midnightMachine = {
  id: 'midnight-machine',
  name: 'Midnight Machine',
  hint: ['It was going to be the greatest machine of all, but it isn’t finished. Three pieces are missing.', 'Glue a line into the slide, draw the missing domino, and draw a bridge over the pit that bears a rock. Then go up and push the ball.'],
  spawn: { x: 1, y: 0.85 },
  exit: { x: GATE + 4.5, y: 0 },
  ink: { black: 330, glue: 30 },
  par: 120,
  brushes: ['pen', 'marker'],
  time: 140,
  bounds: { left: -2, right: GATE + 9, bottom: PIT.floor - 1, top: 13 },
  holiday: { night: true, moon: { x: 32, y: 10.6, r: 1.3 }, lights: [[[9, 9.4], [17, 7.6], [25, 9], [33, 7.4], [GATE - 0.8, 8.4]]] },
  solids: [
    yard([[-1, 0], [HUMP.left, 0], [HUMP.left, HUMP.y], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [DISH.x - DISH.half - 0.8, -0.2], [DISH.x - DISH.half, DISH.floor], [DISH.x + DISH.half, DISH.floor], [DISH.x + DISH.half, 0], [GATE + 8, 0]], 22),
    glued(-1, 2.6, 0.7, 3.2),
    glued(SHELF.left, HIGH - 0.6, SHELF.right, HIGH),
    { color: STONE, superglue: true, points: [[LOW.left, 3.6], [LOW.right, 0.6], [LOW.right + 0.3, 0.6], [LOW.right + 0.3, 1.1], [LOW.left, 4.2]].map(([x, y]) => ({ x, y })) },
    { color: STONE, superglue: true, permanent: true, points: [[PERCH.left, PERCH.y - 0.5], [PERCH.right, PERCH.y - 0.5], [PERCH.right, PERCH.y], [(PERCH.left + PERCH.right) / 2, PERCH.y - 0.015], [PERCH.left, PERCH.y]].map(([x, y]) => ({ x, y })) },
    { color: STONE, superglue: true, permanent: true, points: box(GATE - 0.8, 2.8, GATE + 0.8, 22) },
  ],
  blocks: row,
  boulders: [{ x: (PERCH.left + PERCH.right) / 2, y: PERCH.y + ROCK * 1.01, r: ROCK, color: STONE }],
  balls: [{ x: SHELF.right - 2.2, y: HIGH + 0.5, r: 0.5, kind: 'bowling' }],
  scales: [{ x: DISH.x, y: DISH.floor, w: 2.6, needs: 150, lock: 'red', wire: [[DISH.x + 1.5, DISH.floor - 0.4], [GATE, DISH.floor - 0.4], [GATE, -0.2]] }],
  gates: [{ x: GATE, y: 0, h: 2.8, lock: 'red' }],
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  clouds: clouds([[14, 9.6, 1.2], [24, 10.4, 1.3], [38, 8.4, 1.1], [48, 9.6, 1.2]]),
};
