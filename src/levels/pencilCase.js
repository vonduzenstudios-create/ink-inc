import { STONE, WOOD } from '../art/palette.js';
import { clouds, glued, yard } from './shapes.js';

const DIP = { left: 18, right: 24, floor: -1.8 };
const DRAIN = { left: 20.8, right: 21.2 }; // for the water that ends up in the basket
const SUMP = { left: 17, right: 25, floor: -6.4, top: -3.4 };
const LOFT = { right: 5, y: 6 };
const TRAY = { left: 8, right: 15, y: 10 };
const CUP = { left: 19.8, right: 22.2, y: 6 };
const PLANK = { left: 25.2, right: 28, y: 5 };
const PIT = { left: 34.6, right: 36, floor: -1.2, water: -0.6 };
const ROOF = { left: 35.5, y: 8 };
const WIDE = 41;
const SKY = 26;

const slab = (points) => ({ color: STONE, superglue: true, points: points.map(([x, y]) => ({ x, y })) });

/** Five apples around one basket. Each of them needs another tool out of the pencil case, or the page itself. */
export const pencilCase = {
  id: 'pencil-case',
  name: 'The Whole Pencil Case',
  hint: ['Five apples, and every one of them is stuck in another way. Take whatever the pencil case has.', 'A slope for the one on the left, tip the page for the one in the dish, erase the cup, burn the plank, and fill the well with water. The way out is up on the right.'],
  spawn: { x: 16, y: 1 },
  exit: { x: 39, y: ROOF.y },
  ink: { black: 210, glue: 36, helium: 48, watercolor: 24, whiteout: 6 },
  par: 70,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  tilt: true,
  bounds: { left: -2, right: WIDE + 1, bottom: SUMP.floor - 1, top: 18 },
  water: [{ x: PIT.left, y: PIT.water, w: PIT.right - PIT.left }],
  fires: [{ x: 31.2, y: 0.6, w: 2 }],
  solids: [
    yard(
      [
        [-1, 1.2], [DIP.left, 0], [DIP.left, DIP.floor],
        [DRAIN.left, DIP.floor], [DRAIN.left, SUMP.top], [SUMP.left, SUMP.top], [SUMP.left, SUMP.floor],
        [SUMP.right, SUMP.floor], [SUMP.right, SUMP.top], [DRAIN.right, SUMP.top], [DRAIN.right, DIP.floor],
        [DIP.right, DIP.floor], [DIP.right, 0],
        [30, 0.6], [32.4, 0.6], [PIT.left, 0.8], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 2.6], [WIDE, 2.6],
      ],
      SKY,
    ),
    // The loft slopes down to the apple more steeply than the page tips, and has room to get behind it.
    slab([[-1, LOFT.y - 2.1], [1.8, LOFT.y - 2.1], [LOFT.right, LOFT.y - 0.6], [LOFT.right, LOFT.y], [1.6, LOFT.y - 1.5], [0.8, LOFT.y - 1.5], [-1, LOFT.y]]),
    // The tray, with a dish that the apple only leaves when the page is tipped.
    slab([[TRAY.left, TRAY.y - 0.7], [TRAY.right, TRAY.y - 0.7], [TRAY.right, TRAY.y], [11, TRAY.y], [10, TRAY.y - 0.15], [9, TRAY.y], [TRAY.left, TRAY.y + 1.2]]),
    glued(CUP.left - 0.4, CUP.y - 0.5, CUP.right + 0.4, CUP.y),
    glued(CUP.left - 0.4, CUP.y, CUP.left, CUP.y + 1.6),
    glued(CUP.right, CUP.y, CUP.right + 0.4, CUP.y + 1.6),
    glued(PLANK.left, PLANK.y - 0.4, PLANK.left + 0.2, PLANK.y),
    glued(PLANK.right - 0.2, PLANK.y - 0.4, PLANK.right, PLANK.y),
    // Posts on both sides, so that this apple stays there when the page is tipped.
    glued(PLANK.left - 0.3, PLANK.y - 0.4, PLANK.left, PLANK.y + 1.2),
    glued(PLANK.right, PLANK.y - 0.4, PLANK.right + 0.3, PLANK.y + 1.2),
    glued(ROOF.left, ROOF.y - 0.8, WIDE, ROOF.y),
  ],
  blocks: [{ x: (PLANK.left + PLANK.right) / 2, y: PLANK.y + 0.27, w: PLANK.right - PLANK.left - 0.08, h: 0.5, density: 60, color: WOOD, burns: true }],
  apples: [
    { x: 1.4, y: LOFT.y - 1, r: 0.5 },
    { x: 10, y: TRAY.y + 0.4, r: 0.5 },
    { x: 21, y: CUP.y + 0.5, r: 0.5 },
    { x: 26.6, y: PLANK.y + 1.04, r: 0.5 },
    { x: 35.3, y: PIT.water + 0.3, r: 0.45, density: 5 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 5.8, h: 1.8 },
  clouds: clouds([[3, 11, 1.1], [18, 13, 1.3], [31, 11, 1.2]]),
};
