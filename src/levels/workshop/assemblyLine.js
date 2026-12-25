import { clouds, glued, yard } from '../shapes.js';
import { STONE } from '../../art/palette.js';
import { gift, indoors, lightsAcross } from './look.js';

const HIGH = { y: 6.4, from: 7, to: 20 };
const LOW = { y: 2.4, from: 25.8, to: 36.5 };
const SPEED = 2.6;
const middle = ({ from, to }) => (from + to) / 2;

/** Two conveyor belts with a piece missing between them. The belts only run while someone stands on the plate, so there is time to draw. */
export const assemblyLine = {
  id: 'assembly-line',
  name: 'Assembly Line',
  hint: ['The presents belong in the red sack, but a piece of the machine is missing. The belts run while something heavy is on the red plate.', 'Draw a slide from the purple stone at the end of the upper belt down to the notch in the other one. Then stand on the red plate.'],
  spawn: { x: 11, y: 0.85 },
  exit: { x: 1.2, y: 0 },
  ink: { black: 45 },
  par: 15,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: 45, bottom: -2, top: 13 },
  solids: [
    yard([[-1, 0], [44, 0]], 22),
    // The slide lies on this one, a little lower than the belt, so that nothing bumps into its end.
    glued(HIGH.to + 0.05, HIGH.y - 1, HIGH.to + 0.9, HIGH.y - 0.45),
    // It stands in the notch of this one, which holds its foot.
    { color: STONE, superglue: true, points: [[24.2, 1.6], [LOW.from - 0.05, 1.6], [LOW.from - 0.05, LOW.y + 0.02], [25.25, LOW.y + 0.02], [25.15, LOW.y - 0.18], [24.2, LOW.y - 0.18]].map(([x, y]) => ({ x, y })) },
  ],
  scales: [{ x: 5, y: 0, needs: 50, lock: 'red', wire: [[5, -0.95], [middle(HIGH), -0.95]] }],
  belts: [
    { x: middle(HIGH), y: HIGH.y, w: HIGH.to - HIGH.from, speed: SPEED, lock: 'red' },
    { x: middle(LOW), y: LOW.y, w: LOW.to - LOW.from, speed: SPEED, lock: 'red' },
  ],
  apples: [gift(9, HIGH.y, 0), gift(12, HIGH.y, 1), gift(15, HIGH.y, 2)],
  basket: { x: 39.3, y: 0, w: 4.2, h: 1.7, sack: true },
  ...indoors(lightsAcross(0, 43, 10.6)),
  clouds: clouds([]),
};
