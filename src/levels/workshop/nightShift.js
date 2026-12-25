import { STONE } from '../../art/palette.js';
import { glued, thornsOn, yard } from '../shapes.js';
import { gift, indoors } from './look.js';

const belt = (from, to, y, speed) => ({ x: (from + to) / 2, y, w: to - from, speed });
const shape = (...points) => ({ color: STONE, superglue: true, points: points.map(([x, y]) => ({ x, y })) });

/** No pens, only correction fluid. Belts run back and forth below three presents, which have to be cut loose in the right place. */
export const nightShift = {
  id: 'night-shift',
  name: 'Night Shift',
  hint: ['The belts are running, but the presents are stuck on their shelves. Correction fluid cuts purple stone, and nothing else is needed.', 'Cut a hole under the left present, and the stone that stands across the middle belt. The present on the slope has to slide off to the left, so cut away its lower rim.'],
  spawn: { x: 28, y: 0.85 },
  exit: { x: 39, y: 0 },
  ink: { whiteout: 60 },
  par: 22,
  brushes: [],
  time: 90,
  bounds: { left: -2, right: 42, bottom: -2, top: 17 },
  solids: [
    yard([[-1, 0], [41, 0]], 26),
    // The left present, over the top belt.
    shape([4.5, 12.4], [9.5, 12.4], [9.5, 13.6], [9, 13.6], [9, 13], [5, 13], [5, 13.6], [4.5, 13.6]),
    // It has to get past this on the middle belt.
    glued(11, 6.75, 11.8, 9),
    // The present on the slope, with a rim at its lower end.
    shape([25.6, 12], [33.6, 13.8], [33.6, 15.2], [33.1, 15.2], [33.1, 14.3], [26.1, 12.7], [26.1, 13.7], [25.6, 13.7]),
    // One that lies in a chute with a stone in it.
    shape([17.6, 13.6], [18.2, 13.6], [18.2, 14.8], [17.6, 14.8]),
    shape([15.2, 13], [18.2, 13], [18.2, 13.6], [15.8, 13.6], [15.8, 14.8], [15.2, 14.8]),
  ],
  belts: [belt(4, 20, 10, 2.6), belt(7, 22.4, 6.6, -2.6), belt(4, 19, 3.2, 2.6), belt(24, 29.2, 8.4, -2.6), belt(29.8, 34.5, 8.4, 2.6)],
  apples: [gift(7, 13, 0), gift(16.7, 13.6, 1), gift(26.69, 12.85, 2, { angle: 0.225 })],
  basket: { x: 22.6, y: 0, w: 6.2, h: 1.8, sack: true },
  thorns: [thornsOn(33, 37, 0, 0.8)],
  ...indoors([[0, 11], [3.6, 11.6]], [[35, 11.6], [40.5, 11]]),
};
