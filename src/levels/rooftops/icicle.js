import { yard } from '../shapes.js';
import { BRICK, SLATE, eve, icicle, present, wall, windows } from './houses.js';

const EAVE = { x: 6.4, y: 12, thick: 0.8 };
const SPIKE = { x: 5.4, w: 1.9, h: 4.6 };
const SAW = { x: 8.6, height: 1.3, left: 3.6, right: 4.2 };
const HOUSE = { left: 14.9, right: 28, roof: 6.9, low: 6, top: 5 };
const FLUE = { x: 19.6, w: 2.4 };
const SLOT = 0.95; // under the front wall, for someone who crouches, but not for a present
const POST = SAW.x + SAW.right + 0.12;

/** A giant icicle over one end of a seesaw, a present on the other end, and a chimney across the street. */
export const icicleLevel = {
  id: 'icicle-express',
  name: 'Icicle Express',
  hint: ['No pens tonight, only white-out. But look at that icicle, and what is right under it.', 'Brush across the icicle where it hangs from the roof, and stay away from the seesaw. Then duck under the wall of the house.'],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 26.2, y: 0 },
  ink: { whiteout: 12 },
  par: 6,
  brushes: [],
  time: 40,
  holiday: eve([12, 15.5], [[[6.4, 11.4], [HOUSE.left, 7]]]),
  bounds: { left: -2, right: HOUSE.right + 1, bottom: -1, top: 19 },
  permanent: [{ x: -1, y: EAVE.y - 0.05, w: 9, h: 2 }, { x: POST - 1, y: -1, w: 20, h: 12 }],
  solids: [
    { ...yard([[-1, 0], [HOUSE.right, 0]], 26), color: BRICK },
    wall(-1, EAVE.y, EAVE.x, EAVE.y + EAVE.thick, SLATE),
    icicle(SPIKE.x, EAVE.y, SPIKE.w, SPIKE.h),
    icicle(1.6, EAVE.y, 0.7, 1.5), icicle(2.9, EAVE.y, 0.9, 2.1),
    wall(POST, 0, POST + 0.35, 0.75, SLATE),
    wall(HOUSE.left, SLOT, HOUSE.left + 0.7, HOUSE.top, SLATE),
    { color: SLATE, superglue: true, points: [{ x: HOUSE.left - 0.6, y: HOUSE.top }, { x: FLUE.x, y: HOUSE.top }, { x: FLUE.x, y: HOUSE.low }, { x: HOUSE.left - 0.6, y: HOUSE.roof }] },
    wall(FLUE.x + FLUE.w, HOUSE.top, HOUSE.right, HOUSE.low, SLATE),
    wall(FLUE.x + FLUE.w, HOUSE.top - 1.4, FLUE.x + FLUE.w + 0.6, 13),
    wall(FLUE.x - 0.5, HOUSE.top - 1.4, FLUE.x, HOUSE.top),
  ],
  seesaws: [{ ...SAW, y: 0 }],
  apples: [present(SAW.x + SAW.right - 0.35, 0.36, 2, { r: 0.45 })],
  basket: { x: FLUE.x + FLUE.w / 2, y: 0, w: 2.6, h: 1.5, sack: true },
  rooms: [{ x: HOUSE.left, y: 0, w: HOUSE.right - HOUSE.left, h: HOUSE.top }],
  windows: windows([17.2], [3]),
  trees: [{ x: 24, y: 0, h: 4.4 }],
};
