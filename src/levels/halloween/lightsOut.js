import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { haunted, wall } from './parts.js';

const HOLE = { left: 11.4, right: 14, floor: -3 };
const SHELF = { left: 15.2, right: 19.8, y: 3.2 };
const STEP = { x: 23.2, y: 2.4 };
const GATE = 33.6;
const ROOF = 9.4;
const lamp = (x, y, more) => ({ x, y, w: 0.9, lamp: 'pumpkin', ...more });

/** A dark cellar. Fire has to be led from lantern to lantern, and nobody is safe in between. */
export const lightsOut = {
  id: 'lights-out',
  name: 'Lights Out',
  hint: ['Something is moving in the dark, but it can’t stand light. Light all three lanterns with a red dot and the red gate opens.', 'What you draw burns from one end to the other. A thin line burns fastest. Lead it over the floor from a lit lantern into the next one, and wait in the light until the fire is there.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 39, y: 0 },
  ink: { black: 90 },
  par: 14,
  brushes: ['fineTip', 'pen'],
  time: 80,
  theme: haunted({
    dark: 0.98, own: 3.4, bats: 0,
    webs: [{ x: 0, y: ROOF, r: 2.6 }, { x: GATE - 0.6, y: ROOF, r: 3, way: -1 }, { x: SHELF.right, y: SHELF.y - 0.5, r: 1.2 }],
    eyes: [{ x: 12.7, y: -1.4 }, { x: 8, y: 6.6 }, { x: 17.6, y: 7.6 }, { x: 21.6, y: 1.2 }, { x: 26, y: 8.4 }, { x: 30.8, y: 6.2 }],
  }),
  bounds: { left: -1, right: 43, bottom: HOLE.floor - 1, top: ROOF + 1 },
  fires: [lamp(4.6, 0), lamp(9.2, 0, { out: true, lock: 'red' }), lamp(17.4, SHELF.y, { out: true, lock: 'red' }), lamp(28, STEP.y, { out: true, lock: 'red' })],
  solids: [
    yard([[0, 0], [HOLE.left, 0], [HOLE.left, HOLE.floor], [HOLE.right, HOLE.floor], [HOLE.right, 0], [STEP.x, 0], [STEP.x, STEP.y], [30.6, STEP.y], [30.6, 0], [42, 0]], 24),
    wall(0, ROOF, 42, ROOF + 3),
    wall(SHELF.left, SHELF.y - 0.5, SHELF.right, SHELF.y),
    wall(GATE - 0.6, 3.2, GATE + 0.6, ROOF),
  ],
  gates: [{ x: GATE, y: 0, h: 3.2, lock: 'red' }],
  spooks: [
    { kind: 'ghost', x: 13.6, y: 6.6, hunts: true, speed: 3.2, wakes: 9 },
    { kind: 'ghost', x: 24.4, y: 7, hunts: true, speed: 3, wakes: 9 },
  ],
  thorns: [bed(HOLE.left, HOLE.right, HOLE.floor, 0.8)],
};
