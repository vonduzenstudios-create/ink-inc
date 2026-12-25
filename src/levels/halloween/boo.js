import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { haunted, wall } from './parts.js';

const LEDGE = { right: 6, y: 4.7 };
const START = 21;
const GATE = 32;
const PIT = { left: 39, right: 45.6, floor: -4 };

/** Ghosts that only come closer behind the player's back. The key is on one side and the door on the other. */
export const boo = {
  id: 'boo',
  name: 'Boo!',
  hint: ['These ghosts are shy. Look at one and it hides its face and stays where it is. Turn your back and it comes for you.', 'Look at the ghost while you draw. You can jump over one that hides. And no ghost comes near a lantern that is lit.'],
  spawn: { x: START, y: 0.85 },
  exit: { x: 55, y: 0 },
  ink: { black: 90 },
  par: 22,
  brushes: ['pen', 'marker'],
  time: 80,
  theme: haunted({
    moon: { x: 14, y: 10.6, r: 2 },
    graves: [{ x: 8.6, y: 0 }, { x: 11.4, y: 0, h: 1.5 }, { x: 14, y: 0 }, { x: 25.6, y: 0, h: 1.4 }, { x: 28.4, y: 0 }, { x: 35.6, y: 0 }, { x: 48.4, y: 0, h: 1.5 }, { x: 51, y: 0 }],
    trees: [{ x: 17.4, y: 0, h: 6 }, { x: 37, y: 0, h: 5.4, way: -1 }, { x: 57.4, y: 0, h: 6 }],
    fences: [{ x: 22.6, y: 0, w: 7 }],
    mist: 1.6,
  }),
  bounds: { left: -2, right: 60, bottom: PIT.floor - 1, top: 14 },
  solids: [
    yard([[-1, LEDGE.y], [LEDGE.right, LEDGE.y], [LEDGE.right, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [59, 0]], 24),
    wall(GATE - 0.6, 3.4, GATE + 0.6, 24),
  ],
  fires: [{ x: START + 2.2, y: 0, w: 1, lamp: 'pumpkin' }, { x: 36, y: 0, w: 1, lamp: 'pumpkin' }],
  gates: [{ x: GATE, y: 0, h: 3.4, lock: 'blue' }],
  keys: [{ x: 1.4, y: LEDGE.y + 1, lock: 'blue' }],
  spooks: [
    { kind: 'ghost', x: 15.4, y: 3.4, shy: true, speed: 3, wakes: 16 },
    { kind: 'ghost', x: 28, y: 3.4, shy: true, speed: 2.4, wakes: 12 },
    { kind: 'ghost', x: 51, y: 3, shy: true, speed: 3, wakes: 14 },
  ],
  thorns: [bed(PIT.left, PIT.right, PIT.floor)],
};
