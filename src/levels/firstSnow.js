import { bed } from './land.js';
import { clouds } from './parts.js';
import { hillside, snowball, snowfield } from './winter.js';

const HIGH = 9.5;
const CRACK = { left: 15, right: 18, y: 7.6, floor: 3.2 };
const DIP = { left: 41, right: 45.4, y: -1.5, far: 1.1 };
const GATE = 51;

/** A snowball gets bigger the farther it rolls. At the foot of the hill this one weighs enough for the scale. */
export const firstSnow = {
  id: 'first-snow',
  name: 'First Snow',
  hint: ['The red scale wants a lot more than you weigh. But snowballs grow when they roll!', 'Draw a line over the crack in the hill. Then push the little snowball over the edge and let it roll.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: GATE + 6, y: DIP.far },
  ink: { black: 66 },
  par: 22,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: GATE + 11, bottom: -3, top: 19 },
  solids: [
    snowfield([
      [-1, HIGH], [8, HIGH], ...hillside(8, HIGH, CRACK.left - 0.6, CRACK.y + 0.12, 5), [CRACK.left, CRACK.y], [CRACK.left + 0.4, CRACK.floor], [CRACK.right - 0.4, CRACK.floor], [CRACK.right, CRACK.y - 0.7],
      ...hillside(CRACK.right, CRACK.y - 0.7, DIP.left - 4, 0, 14), [DIP.left, 0], [DIP.left, DIP.y], [DIP.right, DIP.y], [DIP.right, DIP.far], [GATE + 10, DIP.far],
    ], { sky: 30, bottom: -10 }),
  ],
  balls: [snowball(5, HIGH, 0.6, { most: 1.7 })],
  scales: [{ x: (DIP.left + DIP.right) / 2, y: DIP.y, w: 3.6, needs: 90, lock: 'red', wire: [[DIP.right - 0.4, DIP.y - 0.65], [GATE, DIP.y - 0.65], [GATE, DIP.far - 0.1]] }],
  gates: [{ x: GATE, y: DIP.far, h: 5, lock: 'red' }],
  thorns: [bed(CRACK.left + 0.4, CRACK.right - 0.4, CRACK.floor, 0.8)],
  clouds: clouds([6, 15.5, 1.2], [24, 13.5, 1.4], [40, 9.5, 1.2], [56, 10, 1.1]),
  holiday: { snow: 0.5, snowmen: [{ x: GATE + 8.6, y: DIP.far, h: 2.4, way: -1 }] },
};
