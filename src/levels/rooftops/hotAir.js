import { WOOD } from '../../art/palette.js';
import { yard } from '../shapes.js';
import { BRICK, SLATE, eve, present, wall, windows } from './houses.js';

const LOW = 3;
const HIGH = 8.2;
const FLOOR = -2.4;
const LIFT = { x: 11, w: 2.4, top: LOW }; // the flue that carries things up
const HOUSE = { left: 14.3, right: 26, floor: 2.6 }; // its top floor is cut open
const FLUE = { x: 18.4, w: 2.4 }; // the one that they go down

/** A cold fireplace under a chimney. Once somebody lights it, whatever lies over the chimney goes up. */
export const hotAir = {
  id: 'hot-air',
  name: 'Hot Air',
  hint: ['That roof is far too high to jump to, but warm air rises. A pity that the fireplace under this chimney is cold.', 'Push the present onto the board over the chimney and stand beside it. Then draw a line from the fire to the cold logs, hold on, and ride up.'],
  spawn: { x: 1.5, y: LOW + 0.85 },
  exit: { x: 24, y: HOUSE.floor },
  ink: { black: 24 },
  par: 8,
  brushes: ['pen'],
  time: 75,
  holiday: eve([3.5, 13.5]),
  bounds: { left: -2, right: HOUSE.right + 1, bottom: FLOOR - 1, top: 19 },
  fires: [{ x: 8.7, y: FLOOR + 0.02, w: 1.4 }, { x: LIFT.x + LIFT.w / 2, y: FLOOR + 0.02, w: 1.5, out: true }],
  drafts: [{ x: LIFT.x, y: FLOOR, w: LIFT.w, h: LIFT.top - FLOOR, speed: 22, fire: 1, over: 30 }],
  solids: [
    { ...yard([[-1, FLOOR], [HOUSE.left, FLOOR], [HOUSE.left, HOUSE.floor], [HOUSE.right, HOUSE.floor]], 28), color: BRICK },
    wall(-1, LOW - 0.8, LIFT.x, LOW, SLATE),
    wall(LIFT.x + LIFT.w, LOW - 0.8, HOUSE.left, LOW, SLATE),
    ...[LIFT.x - 0.5, LIFT.x + LIFT.w].map((x) => wall(x, LOW - 2.2, x + 0.5, LOW)),
    wall(HOUSE.left, HOUSE.floor, HOUSE.left + 0.6, HIGH),
    { color: SLATE, superglue: true, points: [{ x: HOUSE.left, y: HIGH - 0.9 }, { x: FLUE.x, y: HIGH - 0.9 }, { x: FLUE.x, y: HIGH - 0.35 }, { x: HOUSE.left, y: HIGH }] },
    wall(FLUE.x + FLUE.w, HIGH - 0.9, HOUSE.right, HIGH, SLATE),
    wall(FLUE.x - 0.5, HIGH - 1.7, FLUE.x, HIGH - 0.9),
    wall(FLUE.x + FLUE.w, HIGH - 1.7, FLUE.x + FLUE.w + 0.5, HIGH + 2.2),
  ],
  blocks: [{ x: LIFT.x + LIFT.w / 2 + 0.05, y: LOW + 0.16, w: 3.4, h: 0.3, density: 30, color: WOOD }],
  apples: [present(6, LOW, 3)],
  basket: { x: FLUE.x + FLUE.w / 2, y: HOUSE.floor, w: 2.6, h: 1.4, sack: true },
  rooms: [{ x: -1, y: FLOOR, w: HOUSE.left + 1, h: LOW - 0.8 - FLOOR }, { x: HOUSE.left, y: HOUSE.floor, w: HOUSE.right - HOUSE.left, h: HIGH - 0.9 - HOUSE.floor }],
  windows: windows([16.5, 19.6, 22.7], [0]),
  trees: [{ x: 22.3, y: HOUSE.floor, h: 4 }],
};
