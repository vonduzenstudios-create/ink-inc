import { STONE } from '../../art/palette.js';
import { glued } from '../shapes.js';
import { field, outside, turkey } from './look.js';

const FIELD = { left: 17, right: 62 };
const BACK = 1.15; // how high a rider stands
const over = (x) => glued(x, BACK + 0.3, x + 0.7, BACK + 1.2); // to jump over
const under = (x, w = 3) => glued(x, BACK + 1.05, x + w, BACK + 5.2); // to duck under

/** A field of thorns that only a turkey can cross, with things in the way of whoever sits on it. There and back again. */
export const turkeyRodeo = {
  id: 'turkey-rodeo',
  name: 'Turkey Rodeo',
  hint: ['Thorns don’t hurt a turkey. Hop onto its back and it runs, all the way through and back again.', 'The green key is on the far side. Up there, duck under the high stones and jump over the low ones.'],
  spawn: { x: 8, y: 0.85 },
  exit: { x: 1, y: 0 },
  ink: { black: 9 },
  par: 3,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: 73, bottom: -2, top: 12 },
  solids: [
    field([[-1, 0], [72, 0]], 22),
    { ...glued(3.4, 3, 5, 22), color: STONE },
    under(25), over(35), under(43, 4), over(53),
  ],
  gates: [{ x: 4.2, y: 0, h: 3, lock: 'green' }],
  keys: [{ x: 69, y: 2.6, lock: 'green' }],
  blocks: [{ ...turkey(14, 0, { also: 68 }), w: 1.24, h: 1.3 }],
  bookmarks: [{ x: 65.5, y: 0 }],
  thorns: [{ points: [{ x: FIELD.left, y: 0 }, { x: FIELD.right, y: 0 }], height: 0.6 }],
  stains: [{ x: FIELD.left - 0.5, y: -0.4, w: FIELD.right - FIELD.left + 1, h: 12 }],
  ...outside([12, 8.6, 1.2], [31, 9.6, 1.3], [50, 9, 1.1], [67, 8.6, 1.3]),
};
