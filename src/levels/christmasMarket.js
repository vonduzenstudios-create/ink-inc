import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const WHEEL = { x: 13, y: 7.7, r: 5.4 };
const TOP = WHEEL.y + WHEEL.r;
const LEDGE = { left: 20.6, y: 7.4 };
const RIGHT = 30;

/** A Ferris wheel that nobody turns, because the motor is broken. A weight in the gondola at the top takes the one at the bottom up. */
export const christmasMarket = {
  id: 'christmas-market',
  name: 'Christmas Market',
  hint: ['The Ferris wheel at the market has no motor any more. But it turns by itself as soon as one side is heavier.', 'Get into the lowest gondola and draw something heavy in the one at the top: a closed shape, filled with ink. Take the key up there, and jump down to the ledge on the right.'],
  spawn: { x: 1.5, y: 1.85 },
  exit: { x: RIGHT - 1.6, y: LEDGE.y },
  ink: { black: 60 },
  par: 28,
  brushes: ['pen'],
  time: 140,
  bounds: { left: -2, right: RIGHT + 1, bottom: -2.4, top: TOP + 4 },
  holiday: { snow: 0.3, night: true, moon: { x: 21, y: 15.6, r: 1.1 }, lights: [[[-1, 7.4], [3, 6.4], [6.6, 7.6]], [[19.6, 11.6], [22, 10.8], [25.2, 11.8]]] },
  trees: [{ x: 5, y: 1, h: 4.6 }, { x: 22.6, y: LEDGE.y, h: 3.4 }],
  solids: [
    yard([[-1, 1], [9.4, 1], [9.4, 0], [LEDGE.left, 0], [LEDGE.left, LEDGE.y], [RIGHT, LEDGE.y]], 26),
    { color: STONE, superglue: true, permanent: true, points: box(25.2, LEDGE.y + 2.8, 26.8, 26) },
  ],
  wheels: [{ ...WHEEL }],
  gates: [{ x: 26, y: LEDGE.y, h: 2.8, lock: 'red' }],
  keys: [{ x: WHEEL.x, y: TOP + 0.9, lock: 'red' }],
  clouds: clouds([[3, 11, 1.2], [23.5, 13.4, 1.1]]),
};
