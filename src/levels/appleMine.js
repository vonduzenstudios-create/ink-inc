import { WOOD } from '../art/palette.js';
import { clouds, glued, yard } from './shapes.js';

const BANK = 1; // out of reach of the flood
const DIP = { left: 3.6, right: 8, floor: -2.2 };
const DRAIN = { left: 5.6, right: 6 };
const SUMP = { left: -6, right: 9, floor: -9.2, top: -4.4 };
const SHAFT = { left: 12, right: 15, floor: -12.5 };
const LEFT = { end: 2.6, floor: -12.5, low: -10.7, high: -9.4 }; // the galleries; their ceilings rise towards the shaft
const RIGHT = { end: 25, floor: -6, low: -4.2, high: -2.9 };
const PIT = { left: 3.4, right: 5.4, floor: -14.4, lid: 0.5 }; // at the end of the left gallery
const DAM = { left: 27, right: 27.8, top: 10.2 };
const LAKE = { right: 48, water: 8.2 };
const SKY = 24;

/**
 * A mine with an apple at the end of each gallery and a lake above it. First the player goes down to open both galleries,
 * then back up, and then lets the lake in, which carries the apples up the shaft and over to the basket.
 */
export const appleMine = {
  id: 'apple-mine',
  name: 'Apple Mine',
  hint: ['Apples float. Open up the mine first, get out, and then let the lake do the lifting.', 'Erase the purple lid down there. Burn the wooden door with a rope from the fire. Jump from wall to wall back up, go back to the high bank, and erase the foot of the dam.'],
  spawn: { x: 1.5, y: BANK + 0.85 },
  exit: { x: -3, y: BANK },
  ink: { black: 60, whiteout: 12 },
  par: 24,
  brushes: ['fineTip'],
  time: 300,
  bounds: { left: -7, right: LAKE.right + 5, bottom: PIT.floor - 1, top: 15 },
  water: [{ x: DAM.right, y: LAKE.water, w: LAKE.right - DAM.right }],
  fires: [{ x: 17, y: RIGHT.floor, w: 1.4 }],
  solids: [
    yard(
      [
        [-6, BANK], [DIP.left, BANK], [DIP.left, DIP.floor],
        [DRAIN.left, DIP.floor], [DRAIN.left, SUMP.top], [SUMP.left, SUMP.top], [SUMP.left, SUMP.floor],
        [SUMP.right, SUMP.floor], [SUMP.right, SUMP.top], [DRAIN.right, SUMP.top], [DRAIN.right, DIP.floor],
        [DIP.right, DIP.floor], [DIP.right, -0.9], [SHAFT.left, -0.7],
        [SHAFT.left, LEFT.high], [LEFT.end, LEFT.low], [LEFT.end, LEFT.floor], [PIT.left, LEFT.floor], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, LEFT.floor], [SHAFT.right, SHAFT.floor],
        [SHAFT.right, RIGHT.floor], [RIGHT.end, RIGHT.floor], [RIGHT.end, RIGHT.low], [SHAFT.right, RIGHT.high],
        [SHAFT.right, 0], [LAKE.right, 0], [LAKE.right, 11], [LAKE.right + 4, 11],
      ],
      SKY,
    ),
    glued(PIT.left, LEFT.floor - PIT.lid, PIT.right, LEFT.floor),
    glued(DAM.left, 0, DAM.right, DAM.top),
  ],
  blocks: [{ x: 20.4, y: RIGHT.floor + 1.02, w: 1, h: 2, density: 160, color: WOOD, burns: true }],
  apples: [
    { x: 4.4, y: PIT.floor + 0.5, r: 0.5, density: 4 },
    { x: 23.4, y: RIGHT.floor + 0.4, r: 0.4, density: 4 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 4.2, h: 1.2 },
  bookmarks: [{ x: 2.8, y: BANK }],
  clouds: clouds([[4, 9, 1.2], [18, 11.4, 1.3], [38, 12.4, 1.2]]),
};
