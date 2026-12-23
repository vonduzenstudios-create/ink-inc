import { CLOUD, WOOD } from '../art/palette.js';
import { glued, land } from './shapes.js';

const MOAT = { left: 11, right: 20, floor: -3 };
const WEST = { left: 21, right: 23.2 };
const GATE = 2.4;
const TOP = 9;
const DUNGEON = { left: 25, right: 27, floor: -1.3 };
const DIP = { left: 30.4, right: 35, floor: -3.2 };
const WALK = { left: 35.4, y: 4.6 }; // a walkway along the far wall
const EAST = { left: 41, right: 43 };
const SKY = 26;

/**
 * A castle that can be stormed in any way: over the wall, through the gate that is walled up with books,
 * or under it. Inside are three apples: on the walkway, in the dungeon, and behind a block of wood beside a camp fire. Then there is another wall to get out over.
 */
export const stormTheCastle = {
  id: 'storm-the-castle',
  name: 'Storm the Castle',
  hint: ['Over the wall, through the gate or underneath it: get in, find three apples, and get out again.', 'Correction fluid opens walls, walkways and tunnels, but there isn’t enough for all of them. The block of wood burns if a line leads there from the fire.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 48, y: 0 },
  ink: { black: 240, glue: 36, helium: 36, watercolor: 12, whiteout: 10 },
  par: 90,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 53, bottom: -6, top: 17 },
  water: [{ x: MOAT.left, y: -0.6, w: MOAT.right - MOAT.left }],
  fires: [{ x: 36.4, y: 0, w: 1.8 }],
  solids: [
    land(
      [
        [-1, 0], [MOAT.left, 0], [MOAT.left, MOAT.floor], [MOAT.right, MOAT.floor], [MOAT.right, 0],
        [DUNGEON.left, 0], [DUNGEON.left, DUNGEON.floor + 0.3], [DUNGEON.right, DUNGEON.floor], [DUNGEON.right, DIP.floor - 0.4],
        [DIP.left, DIP.floor - 0.4], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0], [EAST.left, 0.7], [EAST.left, 0], [52, 0],
      ],
      { bottom: -12, sky: SKY },
    ),
    glued(WEST.left, GATE, WEST.right, TOP),
    ...[0, 1, 2].map((i) => glued(WEST.left + i * 0.85, TOP, WEST.left + i * 0.85 + 0.5, TOP + 0.6)),
    glued(DUNGEON.right, DIP.floor - 0.4, DIP.left, 0),
    glued(WALK.left, WALK.y - 0.5, EAST.left, WALK.y),
    glued(EAST.left, 0, EAST.right, TOP),
    ...[0, 1, 2].map((i) => glued(EAST.left + i * 0.75, TOP, EAST.left + i * 0.75 + 0.5, TOP + 0.6)),
  ],
  blocks: [
    ...[0xd8475b, 0x4f8fd8].map((color, i) => ({ x: 22.1, y: 0.6 + i * 1.18, w: 2.1, h: 1.16, density: 110, color, book: true })),
    { x: 38.3, y: 0.92, w: 0.8, h: 1.1, density: 150, color: WOOD, burns: true },
  ],
  apples: [
    { x: 37.6, y: WALK.y + 0.5, r: 0.5 },
    { x: 26.5, y: DUNGEON.floor + 0.5, r: 0.36 },
    { x: 39.4, y: 1.05, r: 0.5 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 3.8, h: 1 },
  bookmarks: [{ x: 24.2, y: 0 }],
  clouds: [
    { x: 4, y: 8.5, scale: 1.3 },
    { x: 14, y: 11.5, scale: 1.2 },
    { x: 31, y: 12, scale: 1.4 },
    { x: 48, y: 9, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
