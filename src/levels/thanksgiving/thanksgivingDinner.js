import { STONE } from '../../art/palette.js';
import { glued, thornsOn } from '../shapes.js';
import { curtain, field, FRUITS, horn, kernels, lid, outside, pot, PUMPKIN, slotOf, stove, turkey } from './look.js';

const PEN = { left: 13.2, right: 17.8, floor: -1 };
const POT = { left: 43, right: 47, floor: -6 };
const STOVE = -7.9;
const TABLE = 3.6;
const LAKE = { left: 55, right: 91, floor: -6, y: -2.6 };
const PIE = { x: 61, y: 2.05, w: 9, h: 3.4, to: 84 };
const TOP = PIE.y + PIE.h / 2 - 0.3;
const CANYON = { left: 101, right: 110, floor: -1.2 };
const MOUTH = { x: 103.6, y: 10.6, size: 1.3 };

// Where the fruit in that horn lies still.
const PLACES = [
  [102.106, 11.52], [102.106, 12.556], [102.106, 13.592], [101.829, 14.592], [101.105, 11.777], [101.102, 12.814], [101.101, 13.852], [100.104, 12.035], [100.097, 13.072], [100.095, 14.11],
  [99.102, 12.292], [99.093, 13.33], [99.09, 14.367], [98.099, 12.55], [98.089, 13.587], [98.085, 14.625], [97.096, 12.808], [97.086, 13.845], [97.08, 14.882], [96.092, 13.066],
  [96.082, 14.103], [96.073, 15.14], [95.087, 13.325], [95.082, 14.371], [95.132, 15.576], [94.188, 13.844], [94.264, 15.008], [93.37, 14.483], [93.449, 15.647], [92.553, 15.124],
];

/** The whole feast on one page: turkeys to weigh, corn to pop, a pie to fly on over the gravy, and a horn of plenty at the end. */
export const thanksgivingDinner = {
  id: 'thanksgiving-dinner',
  name: 'Thanksgiving Dinner',
  hint: ['Everyone is waiting at the table, on the far right. First, shoo both turkeys onto the red scale.', 'Light the stove with a rope and ride the lid up. Stand on the pie, and cut a hole through the stone on the way. At the end, open the horn of plenty and wait.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 118, y: TABLE },
  ink: { black: 60, whiteout: 48 },
  par: 36,
  brushes: ['fineTip'],
  time: 200,
  bounds: { left: -2, right: 124, bottom: STOVE - 1, top: 20 },
  water: [{ x: LAKE.left, y: LAKE.y, w: LAKE.right - LAKE.left }],
  solids: [
    field([
      [-1, 0], [PEN.left, 0], [PEN.left, PEN.floor], [PEN.right, PEN.floor], [PEN.right, 0],
      [slotOf(POT), 0], [slotOf(POT), STOVE], [POT.right, STOVE], [POT.right, TABLE],
      [LAKE.left, TABLE], [LAKE.left, LAKE.floor], [LAKE.right, LAKE.floor], [LAKE.right, TABLE],
      [CANYON.left, TABLE], [CANYON.left, CANYON.floor], [CANYON.right, CANYON.floor], [CANYON.right, TABLE + 0.6], [113, TABLE + 0.6], [115, TABLE], [123, TABLE],
    ], 30),
    glued(28, 4, 29.2, 30),
    pot(POT, 1.4), curtain(POT, 1.4, 30),
    { ...glued(72, TOP + 0.4, 73.2, 30), color: STONE },
    ...horn(MOUTH.x, MOUTH.y, MOUTH.size),
  ],
  blocks: [
    { ...turkey(6.5), w: 1.24, h: 1.3 }, { ...turkey(9.5), w: 1.24, h: 1.3 },
    lid(POT, 3),
    { ...PIE, density: 3, color: PUMPKIN, parade: 'pie', speed: 3.6, tie: [55, 1] },
  ],
  balls: [...kernels(POT.left, POT.floor, 4, 21), ...PLACES.map(([x, y], i) => ({ x, y, r: 0.52, kind: 'gumball', color: FRUITS[(i * 3) % 5] }))],
  scales: [{ x: 15.5, y: PEN.floor, w: 3.8, needs: 85, lock: 'red', wire: [[18.4, -1.6], [27.8, -1.6]] }],
  gates: [{ x: 28.6, y: 0, h: 4, lock: 'red' }],
  fires: [{ x: 33.5, y: 0, w: 1.4 }, stove(POT, STOVE)],
  thorns: [thornsOn(CANYON.left, CANYON.right, CANYON.floor)],
  stains: [{ x: POT.left, y: -2, w: 4, h: 13 }, { x: 65, y: LAKE.y + 0.6, w: 14, h: 17 }, { x: CANYON.left + 1.5, y: CANYON.floor, w: 6, h: 10 }],
  bookmarks: [{ x: 31, y: 0 }, { x: 51, y: TABLE }, { x: 95, y: TABLE }],
  ...outside([8, 9, 1.2], [38, 10, 1.3], [58, 12, 1.2], [80, 13, 1.4], [119, 12, 1.2]),
};
