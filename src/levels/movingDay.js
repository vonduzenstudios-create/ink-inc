import { CLOUD, STONE } from '../art/palette.js';
import { box, glued, land, thornsOn } from './shapes.js';

const GAP = { left: 11, right: 18, floor: -4.5 };
const TUNNEL = { left: 23, right: 31, y: 2.2 };
const POND = { left: 37, right: 51, floor: -2.6 };
const CAVE = { left: 40, right: 48, floor: -8 };
const HILL = { left: 57, top: 3, from: 65, right: 69 };
const DROP = { right: 77, floor: -4.5 };
const LOW = 1; // the far side is lower than the hill
const DIP = { left: 79, right: 83.6, floor: -0.4 };
const SKY = 22;

/**
 * One apple and one basket, with a whole page between them: a gap, a burning tunnel, a pond over a
 * dry cave, and a hill with thorns behind it. Every one of them has to let both the player and the apple pass.
 */
export const movingDay = {
  id: 'moving-day',
  name: 'Moving Day',
  hint: ['One apple, one basket, and a whole page between them. Bring the apple along.', 'Bridge the gap, water the fire, and look below the pond: under the purple floor is a dry cave. A line glued from the hill to the far side is a slide for the apple.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 88, y: LOW },
  ink: { black: 240, glue: 36, helium: 36, watercolor: 24, whiteout: 9 },
  par: 90,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 93, bottom: CAVE.floor - 1, top: 14 },
  water: [{ x: POND.left, y: -0.5, w: POND.right - POND.left }],
  fires: [25.4, 27.2, 29].map((x) => ({ x, y: 0, w: 1.8 })),
  solids: [
    land(
      [
        [-1, 0], [GAP.left, 0], [GAP.left, GAP.floor], [GAP.right, GAP.floor], [GAP.right, 0],
        [POND.left, 0], [CAVE.left, POND.floor], [CAVE.left, CAVE.floor], [CAVE.right, CAVE.floor], [CAVE.right, POND.floor], [POND.right, 0],
        [HILL.left, 0], [HILL.from, HILL.top], [HILL.right, HILL.top], [HILL.right, DROP.floor], [DROP.right, DROP.floor], [DROP.right, LOW],
        [DIP.left, LOW], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, LOW], [92, LOW],
      ],
      { bottom: -15, sky: SKY },
    ),
    { color: STONE, superglue: true, points: box(TUNNEL.left, TUNNEL.y, TUNNEL.right, SKY) },
    glued(CAVE.left - 0.4, POND.floor - 0.8, CAVE.right + 0.4, POND.floor),
  ],
  thorns: [thornsOn(GAP.left, GAP.right, GAP.floor), thornsOn(HILL.right, DROP.right, DROP.floor)],
  apples: [{ x: 5, y: 0.6, r: 0.6 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 3.8, h: LOW - DIP.floor },
  bookmarks: [{ x: 20.5, y: 0 }, { x: 34, y: 0 }, { x: 54, y: 0 }, { x: 67, y: HILL.top }],
  clouds: [
    { x: 4, y: 8, scale: 1.2 },
    { x: 15, y: 9.5, scale: 1.3 },
    { x: 44, y: 8.4, scale: 1.4 },
    { x: 57, y: 10, scale: 1.1 },
    { x: 70, y: 11, scale: 1.2 },
    { x: 87, y: 8.6, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
