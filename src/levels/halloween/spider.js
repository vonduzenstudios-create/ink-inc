import { bed } from '../land.js';
import { box, yard } from '../shapes.js';
import { CRYPT, haunted } from './parts.js';

const PIT = { left: 7, right: 11.5, floor: -3 };
const SHELF = 5.4;
const DROP = { left: 19, right: 30 };
const BEAM = 11.4;
const STEP = 8.2;

/** Nothing but thread, for the player as well as for the spiders. */
export const spider = {
  id: 'along-came-a-spider',
  name: 'Along Came a Spider',
  hint: ['Only thread tonight. The spiders are good with it, and so should you be. They go up and down, so wait for your moment.', 'A tight line over the first pit throws you up. Tie a rope to the stone beam and swing over the second one. Then don’t stop: the big one has seen you.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 50, y: STEP },
  ink: { black: 36 },
  par: 8,
  brushes: ['fineTip'],
  time: 75,
  theme: haunted({
    webs: [{ x: -1, y: 13.6, r: 3.4 }, { x: 23, y: BEAM, r: 1.6, way: -1 }, { x: 26, y: BEAM, r: 1.6 }, { x: 53, y: 14.6, r: 3.6, way: -1 }],
    trees: [{ x: 3.6, y: 0, h: 6.4 }, { x: 33, y: SHELF, h: 6 }],
    moon: { x: 8.6, y: 11, r: 1.8 },
  }),
  bounds: { left: -2, right: 54, bottom: PIT.floor - 1, top: 15 },
  solids: [
    yard([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, SHELF], [DROP.left, SHELF], [DROP.left, PIT.floor], [DROP.right, PIT.floor], [DROP.right, SHELF], [42.4, SHELF], [42.4, STEP], [53, STEP]], 24),
    { color: CRYPT, points: box(23, BEAM, 26, 24) },
  ],
  spooks: [
    { kind: 'spider', x: 15.4, y: 11, path: [[15.4, SHELF + 0.8]], speed: 3, hang: 24 },
    { kind: 'spider', x: 35.4, y: 11, path: [[35.4, SHELF + 0.8]], speed: 3.4, hang: 24 },
    { kind: 'spider', x: 38.8, y: 11, path: [[38.8, SHELF + 0.8]], speed: 3.4, phase: 0.5, hang: 24 },
    { kind: 'spider', x: 20.4, y: 13.6, r: 1.15, hunts: true, from: DROP.right + 0.6, speed: 4.4, wakes: 40, hang: 24 },
  ],
  thorns: [bed(PIT.left, PIT.right, PIT.floor), bed(DROP.left, DROP.right, PIT.floor)],
};
