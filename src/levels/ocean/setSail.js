import { clouds } from '../shapes.js';
import { coast } from './shore.js';

const SEA = -1.2;
const [DOCK, ISLE] = [9, 39];

/** A ship without a sail, and a good wind: whatever stands on its deck is one. */
export const setSail = {
  id: 'set-sail',
  name: 'Set Sail',
  hint: ['A fine ship and a fine wind. Only the sail is missing.', 'Stand at the front of the ship and draw a box behind you for a sail. One as high as two people is fine. A huge one tips the ship over.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: ISLE + 6, y: 0.4 },
  ink: { black: 60 },
  par: 16,
  brushes: ['pen'],
  time: 75,
  theme: { name: 'ocean', sun: { x: 40, y: 9.4 }, palms: [{ x: 3.4, y: 0, h: 5 }, { x: ISLE + 8.2, y: 0.4, h: 4.6, lean: -0.9 }], boats: [{ x: 30, y: SEA + 1.4, w: 8 }] },
  bounds: { left: -2, right: ISLE + 11, bottom: -7, top: 12 },
  water: [{ x: DOCK - 1, y: SEA, w: ISLE - DOCK + 3, current: -0.6 }],
  winds: [{ x: 3, y: 1.4, w: ISLE + 2, h: 10.4, vx: 19, gust: 0.15, shelter: 0.3 }],
  solids: [coast([[-1, 0], [DOCK, 0], [DOCK, -4.5], [DOCK + 5, -6], [ISLE - 8, -6], [ISLE - 1, -3.4], [ISLE, 0], [ISLE + 2, 0.4], [ISLE + 10, 0.4]], 22)],
  blocks: [{ x: DOCK + 3.8, y: SEA + 0.65, w: 7, h: 2.6, ship: true, steady: 2 }],
  clouds: clouds([[4, 9, 1.2], [15, 10, 1.4], [27, 8.8, 1.2], [36, 10, 1.5], [46, 9, 1.2]]),
};
