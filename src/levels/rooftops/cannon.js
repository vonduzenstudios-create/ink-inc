import { yard } from '../shapes.js';
import { rocket } from '../toys.js';
import { BRICK, SLATE, eve, mortar, wall, windows } from './houses.js';

const HOUSE = { left: 12, right: 23, middle: 17.5, floor: -6, top: -1.1 };
const FLUE = { x: 16.2, w: 2.6, top: -0.5 };
const EDGE = 1.1; // of the roof between the cannons
const RIGHT = 35;
const GUNS = [mortar(7, 2.8, 1, 0), mortar(28, 2.8, -1, 1)];
const COLORS = [0xe5484d, 0x4f8fd8, 0xf2b632, 0x3f9d4a, 0xff8fc0];

/** Two chimneys that lean toward the one between them. Each has a firecracker at its bottom and a present on top of that. */
export const cannon = {
  id: 'chimney-cannons',
  name: 'Chimney Cannons',
  hint: ['Two crooked chimneys, each with a present and a firecracker in it. Guess where they point.', 'Draw a line from the fire to the firecracker and keep your distance. Then hop over the chimney in the middle and do the same on the other side.'],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 14, y: HOUSE.floor },
  ink: { black: 45 },
  par: 14,
  brushes: ['fineTip', 'pen'],
  time: 75,
  holiday: eve([17.5, 12.5, 1.9], [[[-1, 8.6], [8, 9.6], [17.5, 8.4], [27, 9.6], [RIGHT, 8.6]]]),
  bounds: { left: -2, right: RIGHT + 1, bottom: HOUSE.floor - 1, top: 15 },
  fires: [{ x: 5.5, y: 0, w: 1.3 }, { x: 29.5, y: 0, w: 1.3 }],
  solids: [
    { ...yard([[-1, 0], [HOUSE.left - 0.5, 0], [HOUSE.left - 0.5, HOUSE.floor], [HOUSE.right + 0.5, HOUSE.floor], [HOUSE.right + 0.5, 0], [RIGHT, 0]], 24), color: BRICK },
    { color: SLATE, superglue: true, points: [{ x: HOUSE.left - 0.5, y: HOUSE.top - 0.6 }, { x: FLUE.x, y: HOUSE.top - 0.6 }, { x: FLUE.x, y: FLUE.top }, { x: HOUSE.left, y: EDGE }, { x: HOUSE.left - 0.5, y: EDGE - 0.6 }] },
    { color: SLATE, superglue: true, points: [{ x: FLUE.x + FLUE.w, y: HOUSE.top - 0.6 }, { x: HOUSE.right + 0.5, y: HOUSE.top - 0.6 }, { x: HOUSE.right + 0.5, y: EDGE - 0.6 }, { x: HOUSE.right, y: EDGE }, { x: FLUE.x + FLUE.w, y: FLUE.top }] },
    wall(FLUE.x - 0.5, HOUSE.top - 1.2, FLUE.x, HOUSE.top - 0.6),
    wall(FLUE.x + FLUE.w, HOUSE.top - 1.2, FLUE.x + FLUE.w + 0.5, HOUSE.top - 0.6),
    ...GUNS.flatMap(({ solids }) => solids),
  ],
  blocks: [...GUNS.map((gun) => gun.cracker), ...COLORS.slice(0, 4).map((color, i) => rocket(32 + i * 0.7, 0.7, { color, bang: 1.4, h: 1.3, angle: 0.24 - i * 0.12 }))],
  apples: GUNS.map((gun) => gun.present),
  basket: { x: HOUSE.middle, y: HOUSE.floor, w: 3, h: 1.3, sack: true },
  rooms: [{ x: HOUSE.left - 0.5, y: HOUSE.floor, w: HOUSE.right - HOUSE.left + 1, h: HOUSE.top - 0.6 - HOUSE.floor }],
  trees: [{ x: 21.3, y: HOUSE.floor, h: 3.9 }],
  windows: windows([1.4, 4.4, 7.4, 26.4, 29.4, 32.4], [-3.4]),
};
