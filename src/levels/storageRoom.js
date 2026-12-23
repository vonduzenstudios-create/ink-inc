import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { land } from './land.js';

const HOLE = { left: 9.4, right: 12.6, bottom: -3.2 };
const LID = { w: 5, h: 0.7 };
const MIDDLE = (HOLE.left + HOLE.right) / 2;
const DIP = { left: 15, right: 19.4, bottom: -1.2 };
const POST = { x: 18.2, bottom: 2.6, top: 9.2 };
const PIT = { left: 20.4, right: 24.2, bottom: -2.4 };

/** Teacher's Apple with a lid on the hole. A balloon takes that off, and a weight lifts the apple. */
export const storageRoom = {
  id: 'storage-room',
  name: 'Storage Room',
  hint: ['Someone put a heavy lid on the apple. One thing at a time: first off with the lid, then out with the apple.', 'Lift the lid with a big balloon on a rope. Then lead a rope from the apple over the purple post, and hang a filled circle on its end.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 28.5, y: 0 },
  ink: { black: 150, helium: 42 },
  par: 68,
  brushes: ['fineTip', 'pen'],
  time: 210,
  bounds: { left: -2, right: 34, bottom: -5, top: 17 },
  solids: [
    {
      color: GRASS,
      points: land([
        [-1, 0], [MIDDLE - LID.w / 2 - 0.1, 0], [MIDDLE - LID.w / 2 - 0.1, -LID.h], [HOLE.left, -LID.h], [HOLE.left, HOLE.bottom], [HOLE.right, HOLE.bottom],
        [HOLE.right, -1.5], [HOLE.right + 0.5, -LID.h], [MIDDLE + LID.w / 2 + 0.1, -LID.h], [MIDDLE + LID.w / 2 + 1.1, 0],
        [DIP.left, 0], [DIP.left, DIP.bottom], [DIP.right, DIP.bottom], [DIP.right, 0], [PIT.left, 0], [PIT.left, PIT.bottom], [PIT.right, PIT.bottom], [PIT.right, 0], [33, 0],
      ], { sky: 25, bottom: -12 }),
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: POST.x, y: POST.bottom }, { x: POST.x + 0.8, y: POST.bottom }, { x: POST.x + 0.8, y: POST.top + 0.8 },
        { x: POST.x - 1.6, y: POST.top + 0.8 }, { x: POST.x - 1.6, y: POST.top }, { x: POST.x, y: POST.top },
      ],
    },
  ],
  blocks: [{ x: MIDDLE, y: -LID.h / 2, w: LID.w, h: LID.h, density: 36, color: WOOD }],
  stains: [{ x: PIT.left, y: PIT.bottom, w: PIT.right - PIT.left, h: 0.9 }],
  apples: [{ x: 10.8, y: HOLE.bottom + 0.6, r: 0.6 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.bottom, w: 3.8, h: 1.1 },
  clouds: [{ x: 4, y: 8, scale: 1.2 }, { x: 11, y: 12, scale: 1.3 }, { x: 26, y: 9, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
