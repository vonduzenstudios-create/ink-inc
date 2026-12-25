import { GRASS, STONE, WOOD } from '../art/palette.js';
import { box, clouds, glued, yard } from './shapes.js';

const WIDE = 16.6;
const THICK = 0.7;
const FIRST = 7.4;
const SECOND = 12.4;
const THIRD = 18;
const HOLE = { left: 0.4, right: 5.2 }; // in the first floor
const HATCH = { left: 8.8, right: 11.8 }; // in the second
const PEG = 0.4;
const PEGS = [0.9, 4.7];
const TRAMPOLINE = 2.9;

const floor = (left, right, y) => ({ ...glued(left, y - THICK, right, y), permanent: true });
const peg = (x, y) => glued(x - PEG / 2, y - PEG, x + PEG / 2, y);

/** Four storeys up a clock tower, each with a problem of its own: a high jump, a trapdoor, the pendulum, and a ceiling. */
export const clockTower = {
  id: 'clock-tower',
  name: 'Clock Tower',
  hint: [
    'Nearly midnight, and the way out is at the top of the tower. Mind the pendulum.',
    'Tie a straight line between the two small blocks and bounce up. Lead a rope from the fire to the trapdoor. Slide under the pendulum for the key. Then erase a hole in the last ceiling.',
  ],
  spawn: { x: 12.5, y: 0.85 },
  exit: { x: 1.6, y: THIRD },
  ink: { black: 120, glue: 60, whiteout: 9 },
  par: 40,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 230,
  bounds: { left: -1, right: WIDE + 1, bottom: -1.5, top: THIRD + 8 },
  holiday: { indoors: true, night: 0.8, moon: { x: 13, y: 23.6, r: 1.2 }, lights: [[[0.2, 6.2], [2.8, 5.4], [5.2, 6.4]], [[0.2, 16.4], [8, 15.6], [WIDE - 0.2, 16.6]]] },
  fires: [{ x: 14.4, y: FIRST, w: 1.2 }],
  solids: [
    { ...yard([[0, 0], [5.6, 0], [5.6, 1.5], [7.2, 1.5], [9.2, 0], [WIDE, 0]], 34), color: GRASS, permanent: true },
    floor(HOLE.right, WIDE, FIRST),
    floor(0, HATCH.left, SECOND),
    floor(HATCH.right, WIDE, SECOND),
    { ...glued(9.4, FIRST + 2, 11.2, FIRST + 2.4), permanent: true }, // a step under the trapdoor
    floor(0, 5.2, THIRD),
    glued(5.2, THIRD - THICK, WIDE, THIRD),
    { color: STONE, superglue: true, permanent: true, points: box(3.6, THIRD + 2.8, 5, 34) },
    ...PEGS.map((x) => peg(x, TRAMPOLINE)),
  ],
  blocks: [{ x: (HATCH.left + HATCH.right) / 2, y: SECOND + 0.22, w: HATCH.right - HATCH.left + 0.9, h: 0.4, density: 60, color: WOOD, burns: true }],
  swings: [{ x: 4.4, y: THIRD - THICK - 0.2, length: 2.95, r: 0.85, angle: 1.1 }],
  gates: [{ x: 4.3, y: THIRD, h: 2.8, lock: 'blue' }],
  keys: [{ x: 1, y: SECOND + 1, lock: 'blue' }],
  bookmarks: [{ x: 6.4, y: FIRST }, { x: 8.2, y: SECOND }],
  clouds: clouds([[9, 23, 1.1]]),
};
