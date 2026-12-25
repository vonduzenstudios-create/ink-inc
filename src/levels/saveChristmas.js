import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, glued, thornsOn, yard } from './shapes.js';

const CLIFF = { right: 6, y: 6.6 };
const CAVE = { left: 0.4, right: 4.8, floor: 0.4, top: 2.9 };
const DIP = { left: 20, right: 25.4, floor: -1.9 };
const TOWER = { x: 33, y: 4.2 };
const PIT = { left: 42, right: 49, floor: -4.6 };
const PILLAR = { right: 55, y: 5.4 };
const SIZE = 0.5;

const post = (x) => ({ x, y: TOWER.y / 2 + 0.02, w: 0.7, h: TOWER.y, density: 60, color: WOOD, burns: true });

/** The presents fell out of the sleigh: on a cliff, into a cave, on a tower of wood and behind a pit. All of them belong in the sack. */
export const saveChristmas = {
  id: 'save-christmas',
  name: 'Save Christmas',
  hint: [
    'Four presents fell out of the sleigh, and all of them have to be back in the sack before midnight.',
    'Draw a slope up to the cliff, and erase the purple wall of the cave under it. Burn the wooden tower with a rope from the fire. A long slope over the pit gets you up to the last one, and the present back down.',
  ],
  spawn: { x: 16, y: 0.85 },
  exit: { x: 12.5, y: 0 },
  ink: { black: 210, glue: 45, whiteout: 12, watercolor: 9 },
  par: 80,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 240,
  bounds: { left: -2, right: PILLAR.right + 1, bottom: PIT.floor - 1, top: 14 },
  fires: [{ x: 38, y: 0, w: 1.4 }],
  solids: [
    {
      ...yard([
        [-1, CLIFF.y + 1.2], [1, CLIFF.y], [CLIFF.right, CLIFF.y], [CLIFF.right, CAVE.top], [CAVE.left, CAVE.top], [CAVE.left, 1.7], [2, CAVE.floor], [CAVE.right, CAVE.floor], [CLIFF.right, 0], [DIP.left, 0], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0],
        [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, PILLAR.y], [53, PILLAR.y], [PILLAR.right, PILLAR.y + 1.2],
      ], 22),
      permanent: true,
    },
    { color: STONE, superglue: true, points: box(CAVE.right, CAVE.floor - 0.4, CAVE.right + 0.7, CAVE.top) },
  ],
  blocks: [post(TOWER.x - 1.3), post(TOWER.x + 1.3), { x: TOWER.x, y: TOWER.y + 0.24, w: 3.8, h: 0.4, density: 60, color: WOOD, burns: true }],
  apples: [
    { x: 3, y: CLIFF.y + SIZE, r: SIZE },
    { x: 3, y: CAVE.floor + SIZE, r: SIZE },
    { x: TOWER.x, y: TOWER.y + 0.45 + SIZE, r: SIZE },
    { x: 51, y: PILLAR.y + SIZE, r: SIZE },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 5.2, h: 1.9 },
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  bookmarks: [{ x: 28, y: 0 }],
  clouds: clouds([[10, 10.4, 1.2], [23, 9.4, 1.3], [38, 10.2, 1.1], [47, 11.4, 1.2]]),
};
