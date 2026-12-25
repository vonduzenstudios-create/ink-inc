import { clouds } from '../shapes.js';
import { coast } from './shore.js';

const SEA = -1.2;
const [DOCK, ISLE] = [9, 46];

/** A ship without a sail, and a good wind: whatever stands on its deck is one. */
export const setSail = {
  id: 'set-sail',
  name: 'Set Sail',
  hint: ['A fine ship and a fine wind. Only the sail is missing.', 'Stand in the ship and draw a big box on its deck. The wind pushes against it and takes the ship across.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: ISLE + 6, y: 0.4 },
  ink: { black: 90 },
  par: 34,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: ISLE + 11, bottom: -7, top: 12 },
  water: [{ x: DOCK - 1, y: SEA, w: ISLE - DOCK + 3, current: -0.7 }],
  winds: [{ x: 3, y: SEA, w: ISLE + 2, h: 13, vx: 17, gust: 0.15, shelter: 0.9 }],
  solids: [coast([[-1, 0], [DOCK, 0], [DOCK, -4.5], [DOCK + 5, -6], [ISLE - 8, -6], [ISLE - 1, -3.4], [ISLE, 0], [ISLE + 2, 0.4], [ISLE + 10, 0.4]], 22)],
  blocks: [{ x: DOCK + 3.6, y: SEA + 0.45, w: 6.4, h: 1.9, ship: true }],
  clouds: clouds([[4, 9, 1.2], [15, 10, 1.4], [27, 8.8, 1.2], [38, 10, 1.5], [50, 9, 1.2]]),
};
