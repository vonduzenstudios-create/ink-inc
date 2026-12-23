import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { box, land, ramp } from './land.js';

const FLOOR = 6;
const TOP = 11;
const BASKET = { x: 18.2, y: -2, w: 3.6 };
const PEG = 0.5;
const peg = (x, y) => ({ color: STONE, superglue: true, points: box(x, y, PEG, PEG) });

/**
 * Three apples on three floors, and nothing but the fine tip. Bounce to the left floor, bounce on to the
 * top, cross to the right on a rope, and push every apple over its edge: all of the ground leads to the basket.
 */
export const treehouse = {
  id: 'treehouse',
  name: 'Treehouse',
  hint: ['Three apples, three floors, one very thin pen. Whatever falls down here rolls into the basket.', 'Tie tight lines between the purple pegs and bounce up on the left. From the very top, hang a rope over to the floor on the right.'],
  spawn: { x: 13.5, y: 1.3 },
  exit: { x: 25, y: 0.4 },
  ink: { black: 60 },
  par: 20,
  brushes: ['fineTip'],
  time: 150,
  bounds: { left: -2, right: 38, bottom: -3, top: 17 },
  solids: [
    { color: GRASS, points: land([[-1, 2], [3, 1.7], [BASKET.x - 2.1, 0], [BASKET.x - 2.1, BASKET.y], [BASKET.x + 2.1, BASKET.y], [BASKET.x + 2.1, 0], [23.6, 0.4], [26.4, 0.4], [34, 1.7], [37, 2]], { sky: 25, bottom: -10 }) },
    { color: WOOD, superglue: true, points: box(-2, FLOOR - 0.7, 6.5, 0.7) },
    { color: WOOD, superglue: true, points: box(11.2, TOP - 0.7, 9.4, 0.7) },
    { color: WOOD, superglue: true, points: box(28, FLOOR - 0.7, 5.6, 0.7) },
    { color: WOOD, superglue: true, points: ramp(-1.4, FLOOR, 2, 1.1) },
    peg(5.9, 2.5), peg(10.8, 2.5), peg(9.9, FLOOR - PEG),
  ],
  apples: [[1.7, FLOOR], [16, TOP], [30.8, FLOOR]].map(([x, y]) => ({ x, y: y + 0.6, r: 0.6 })),
  basket: { x: BASKET.x, y: BASKET.y, w: BASKET.w, h: 1.9 },
  clouds: [{ x: 5, y: 13.5, scale: 1.2 }, { x: 27.5, y: 13.5, scale: 1.3 }, { x: 33, y: 9, scale: 1 }].map((c) => ({ ...c, color: CLOUD })),
};
