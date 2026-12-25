import { smooth, thornsOn, yard } from '../shapes.js';
import { LUNAR, MOON } from './kit.js';

const HOLE = { x: 58, y: -5.4, w: 3 };

/** One stroke, on the largest golf course there is: the ball needs a ramp at the lip, and then it flies in slow motion. */
export const craterGolf = {
  id: 'crater-golf',
  name: 'Crater Golf',
  hint: ['Somebody played golf up here once, and left a ball. It belongs in the basket on the other side of the ravine.', 'Draw a ramp at the end of the slope that points up into the sky. Give the ball a push from the top, and watch.'],
  spawn: { x: -11.5, y: 22.85 },
  exit: { x: 73, y: 1 },
  ink: { black: 40 },
  par: 11,
  brushes: ['marker'],
  time: 90,
  gravity: LUNAR,
  theme: { name: 'space', far: [{ x: 44, y: 22, r: 4, kind: 'earth' }, { x: 66, y: 16, r: 1.6, kind: 'moon' }] },
  bounds: { left: -14, right: 78, bottom: -10, top: 36 },
  solids: [
    { ...yard([[-14, 22], [-7, 22], ...smooth([[-7, 22], [-3.5, 20], [1, 15.6], [6, 10.8], [11, 7], [17, 3.8], [22, 2.4], [26, 2]]), [31, 2], [31, -8], [41, -8], [41, 0.6], ...smooth([[41, 0.6], [46, -0.4], [52, -2.6], [55.5, -3.6]]), [HOLE.x - 2, -3.6], [HOLE.x - 2, HOLE.y], [HOLE.x + 2, HOLE.y], [HOLE.x + 2, -3.6], ...smooth([[60.5, -3.6], [64, -2.6], [67, 0.2], [69, 1]]), [78, 1]], 50), color: MOON, permanent: true },
  ],
  thorns: [thornsOn(31, 41, -8, 1.2)],
  apples: [{ x: -9, y: 22.8, r: 0.8, costume: 'golfBall' }],
  basket: { ...HOLE, h: 1.6 },
};
