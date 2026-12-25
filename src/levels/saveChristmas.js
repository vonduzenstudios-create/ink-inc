import { WOOD } from '../art/palette.js';
import { clouds, glued, thornsOn, yard } from './shapes.js';

const CLIFF = { right: 6, y: 6.6 };
const SHELF = { left: 21.6, right: 23.8, y: 8.4 }; // right over the sack
const DIP = { left: 20, right: 25.4, floor: -3 };
const TOWER = { x: 33, y: 4.2 };
const PIT = { left: 42, right: 49, floor: -4.6 };
const PILLAR = { right: 55, y: 5.4 };
const SIZE = 0.5;

const post = (x) => ({ x, y: TOWER.y / 2 + 0.02, w: 0.7, h: TOWER.y, density: 60, color: WOOD, burns: true });

/** The presents fell out of the sleigh: on a cliff, on a shelf, on a tower of wood and behind a pit. All of them belong in the sack. */
export const saveChristmas = {
  id: 'save-christmas',
  name: 'Save Christmas',
  hint: [
    'Four presents fell out of the sleigh, and all of them have to be back in the sack before midnight.',
    'Draw a slope up to the cliff, and erase the purple shelf over the sack. Burn the wooden tower with a rope from the fire. A long slope over the pit gets you up to the last one, and the present back down. Water puts the fire out.',
  ],
  spawn: { x: 16, y: 0.85 },
  exit: { x: 28, y: 0 },
  ink: { black: 390, glue: 45, whiteout: 12, watercolor: 9 },
  par: 150,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 190,
  bounds: { left: -2, right: PILLAR.right + 1, bottom: PIT.floor - 1, top: 14 },
  holiday: { snow: 0.35, night: true, moon: { x: 34, y: 11.6, r: 1.3 }, lights: [[[CLIFF.right, 8], [12, 7], [18, 8.4], [24, 7.4], [30, 8.2]]] },
  trees: [{ x: 10.4, y: 0, h: 5.2 }, { x: 1.6, y: CLIFF.y, h: 4 }, { x: 53.4, y: PILLAR.y, h: 3.8 }],
  fires: [{ x: 38, y: 0, w: 1.4 }],
  solids: [
    {
      ...yard([
        [-1, CLIFF.y + 1.2], [1, CLIFF.y], [CLIFF.right, CLIFF.y], [CLIFF.right, 0], [DIP.left, 0], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0],
        [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, PILLAR.y], [53, PILLAR.y], [PILLAR.right, PILLAR.y + 1.2],
      ], 22),
      permanent: true,
    },
    glued(SHELF.left, SHELF.y - 0.5, SHELF.right, SHELF.y),
  ],
  blocks: [post(TOWER.x - 1.3), post(TOWER.x + 1.3), { x: TOWER.x, y: TOWER.y + 0.24, w: 3.8, h: 0.4, density: 60, color: WOOD, burns: true }],
  apples: [
    { x: 3, y: CLIFF.y + SIZE, r: SIZE, gift: true, color: 0x4f8fd8 },
    { x: 22.7, y: SHELF.y + SIZE, r: SIZE, gift: true, color: 0xe5484d },
    { x: TOWER.x, y: TOWER.y + 0.45 + SIZE, r: SIZE, gift: true, color: 0x4fae4a },
    { x: 51, y: PILLAR.y + SIZE, r: SIZE, gift: true, color: 0xf2b632 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 5.2, h: 3, sack: true },
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  bookmarks: [{ x: 17.4, y: 0 }],
  clouds: clouds([[10, 10.4, 1.2], [28, 9.8, 1.3], [38, 10.2, 1.1], [47, 11.4, 1.2]]),
};
