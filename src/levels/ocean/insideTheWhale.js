import { box, clouds } from '../shapes.js';
import { coast } from './shore.js';

const FLESH = 0xd9808f;
const BONE = 0xf4ead2;
const ACID = -1;
const TOP = { under: 9, y: 17 };
const HOLE = { left: 35.8, right: 39.2 };

/** Swallowed. Fire under its nose makes the whale sneeze, and there is only one way out for whoever stands under its blowhole. */
export const insideTheWhale = {
  id: 'inside-the-whale',
  name: 'Swallowed',
  hint: ['So that’s what the inside of a whale looks like. If only it would sneeze.', 'Lead a line from the fire over the bones to the red thing that hangs from the ceiling. Then run to the right and wait below the blowhole.'],
  spawn: { x: 4, y: 0.85 },
  exit: { x: 47, y: TOP.y },
  ink: { black: 60 },
  par: 20,
  brushes: ['fineTip'],
  time: 60,
  theme: { name: 'ocean', bare: true, fish: false, gulls: 2, water: 0x9ccf3f, belly: { x: -1, y: 0, w: 45, h: TOP.under } },
  bounds: { left: -2, right: 52, bottom: -5, top: 25 },
  fires: [{ x: 12.6, y: 5.3, w: 1.2 }],
  water: [{ x: 9, y: ACID, w: 23 }],
  cannons: [{ x: 37.5, y: 0.2, angle: Math.PI / 2, power: 29, bore: 3, long: 2.4, hidden: true, fuse: { x: 23.8, y: 6.3 } }],
  solids: [
    { ...coast([[-1, 0], [10, 0], [10, -4], [13, -4], [13, 0], [16, 0], [16, -4], [19, -4], [19, 0], [22, 0], [22, -4], [25, -4], [25, 0], [28, 0], [28, -4], [31, -4], [31, 0], [44, 0], [44, TOP.under], [HOLE.right, TOP.under], [HOLE.right, TOP.y], [51, TOP.y]], 32), color: FLESH },
    { color: FLESH, permanent: true, points: box(-1, TOP.under, HOLE.left, TOP.y) },
    ...[[11.6, 4.8, 3], [17.4, 5.2, 7.4]].map(([x, y, w]) => ({ color: BONE, superglue: true, points: box(x, y, x + w, y + 0.5) })),
  ],
  clouds: clouds([[6, 21, 1.3], [24, 22.5, 1.4], [48, 22, 1.1]]),
};
