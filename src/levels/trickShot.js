import { CLOUD, GRASS } from '../art/palette.js';
import { bed, land } from './land.js';

const TOP = 5;
const EDGE = 8;
const PIT = { right: 14.2, floor: -6 };
const DIP = { left: 14.8, right: 19, y: -0.5, wall: 2.4 }; // for the basket

/** Push the apple off the cliff. A trampoline below bounces it over to the basket, and the wall behind that stops it. */
export const trickShot = {
  id: 'trick-shot',
  name: 'Trick Shot',
  hint: ['The apple belongs in the basket, over on the other side. Could it bounce there?', 'Tie a tight line straight across the pit. Then run at the apple, so that it flies off the edge and bounces.'],
  spawn: { x: 1.5, y: TOP + 0.85 },
  exit: { x: 25, y: DIP.wall },
  ink: { black: 30 },
  par: 20,
  brushes: ['fineTip'],
  time: 75,
  bounds: { left: -2, right: 30, bottom: PIT.floor - 1, top: 14 },
  solids: [
    { color: GRASS, points: land([[-1, TOP], [EDGE, TOP], [EDGE, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [DIP.left, 0], [DIP.left, DIP.y], [DIP.right, DIP.y], [DIP.right, DIP.wall], [29, DIP.wall]], { sky: 22, bottom: -14 }) },
  ],
  thorns: [bed(EDGE, PIT.right, PIT.floor)],
  apples: [{ x: 7.1, y: TOP + 0.6, r: 0.6 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.y, w: DIP.right - DIP.left - 0.4, h: 1.1 },
  clouds: [{ x: 4, y: 11, scale: 1.2 }, { x: 15, y: 9.5, scale: 1.3 }, { x: 26, y: 9.5, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
