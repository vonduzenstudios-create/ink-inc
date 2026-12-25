import { STONE } from '../../art/palette.js';
import { yard } from '../shapes.js';
import { gift, indoors, lightsAcross } from './look.js';

const Y = 6;
const LEFT = { from: 5, to: 19, y: Y };
const RIGHT = { from: 22.9, to: 34, y: Y - 0.45 };
const SMALL = 0.7;
const BIG = { w: 2.6, h: 1.3, density: 20 };
const belt = ({ from, to, y }) => ({ x: (from + to) / 2, y, w: to - from, speed: 2.6, lock: 'red' });

/** Small presents and big ones on the same belt. A gap of the right width sorts them. */
export const sortingOffice = {
  id: 'sorting-office',
  name: 'Sorting Office',
  hint: ['The small presents go in the first sack and the big ones in the second. Right now everything falls through the gap between the belts.', 'Make the gap narrower: glue a short line to the stone in front of the right belt, so that it sticks out to the left. The small ones should still fit through, and the big ones should not.'],
  spawn: { x: 9, y: 0.85 },
  exit: { x: 43.5, y: 0 },
  ink: { black: 60, glue: 60 },
  par: 40,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: 47, bottom: -2, top: 13 },
  solids: [
    yard([[-1, 0], [46, 0]], 22),
    { color: STONE, superglue: true, points: [[21.9, 4.9], [22.8, 4.9], [22.8, Y - 0.42], [21.9, Y - 0.3]].map(([x, y]) => ({ x, y })) },
  ],
  scales: [{ x: 3, y: 0, needs: 50, lock: 'red', wire: [[3, -0.95], [21.8, -0.95]] }],
  belts: [belt(LEFT), belt(RIGHT)],
  apples: [
    gift(17.4, Y, 0, { w: SMALL, to: 0 }), gift(14.8, Y, 1, { ...BIG, to: 1 }), gift(12.2, Y, 4, { w: SMALL, to: 0 }),
    gift(9.6, Y, 2, { ...BIG, to: 1 }), gift(7, Y, 3, { w: SMALL, to: 0 }),
  ],
  baskets: [{ x: 20.2, y: 0, w: 5, h: 1.6, sack: true }, { x: 37.2, y: 0, w: 5.4, h: 1.9, sack: true }],
  ...indoors(lightsAcross(0, 45, 10.6)),
};
