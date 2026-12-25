import { bed } from './land.js';
import { clouds } from './parts.js';
import { bricks, cans } from './toys.js';
import { hillside, snowball, snowfield, stuck } from './winter.js';

const HIGH = 13;
const TRENCH = { left: 38, right: 45, floor: -4 };
const FORT = 53;
const SNOWY = [0xffffff, 0xe3f0fa];

/** A fort of snow behind a trench. A snowball that rolls all the way down the hill goes right through it, if it gets across the trench. */
export const snowFort = {
  id: 'snow-fort',
  name: 'Snow Fort',
  hint: ['That fort is far too heavy to push. Send something bigger. But first it has to get over the trench.', 'Draw a strong line over the trench with the marker, a bit higher at the far end. Then roll the snowball down the hill and wait.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: FORT + 21, y: 0 },
  ink: { black: 135 },
  par: 45,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: FORT + 26, bottom: TRENCH.floor - 1, top: HIGH + 9 },
  solids: [
    snowfield([[-1, HIGH], [7, HIGH], ...hillside(7, HIGH, 35, 0, 18), [TRENCH.left, 0], [TRENCH.left, TRENCH.floor], [TRENCH.right, TRENCH.floor], [TRENCH.right, 0], [FORT + 25, 0]], { sky: HIGH + 20, bottom: -14 }),
    stuck(FORT - 0.6, 5.4, 4.7, 20),
  ],
  blocks: [...bricks(FORT, 0, 3, 8, { w: 1.1, h: 0.62, density: 8, colors: SNOWY }), ...cans(FORT + 9, 0, 3)],
  balls: [snowball(4.5, HIGH, 0.6, { most: 2.2 })],
  thorns: [bed(TRENCH.left, TRENCH.right, TRENCH.floor)],
  clouds: clouds([6, HIGH + 5, 1.2], [25, 13.5, 1.4], [42, 9.5, 1.2], [68, 9, 1.3]),
  holiday: { snow: 0.5, snowmen: [{ x: FORT + 14, y: 0, h: 2.6, way: -1, scarf: 0x4f8fd8 }, { x: FORT + 16.6, y: 0, h: 2, way: -1 }] },
};
