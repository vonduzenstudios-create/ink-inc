import { STEEL } from '../../art/palette.js';
import { thornsOn, yard } from '../shapes.js';
import { kernels, outside } from './look.js';

const LEFT = 6; // how high the ground is where it starts
const POT = { left: 12, right: 16, floor: 0 };
const SLOT = 0.42; // too narrow to fall into, but wide enough for a rope
const WALL = 0.5;
const STOVE = -1.9;
const SHELF = 9.6;
const PAN = { left: 30, right: 36.4, floor: SHELF - 1.9 };
const RIM = SHELF + 0.9; // so that it boils over to the right
const PIT = { left: 37.4, right: 46, floor: SHELF - 4 };
const steel = (...points) => ({ color: STEEL, superglue: true, points: points.map(([x, y]) => ({ x, y })) });
/** The bottom of a pot and its left side, with a slot beside it that leads down to the stove. */
const pot = ({ left, right, floor }, top) => steel([left - WALL, floor - 0.4], [right, floor - 0.4], [right, floor], [left, floor], [left, top], [left - WALL, top]);
const slot = ({ left }) => left - WALL - SLOT;

/** Two pots of corn over cold stoves. The first one lifts the player, and the second one boils over and fills a pit. */
export const popcorn = {
  id: 'popcorn',
  name: 'Popcorn',
  hint: ['Hot corn pops, and then it needs much more room. The stoves are cold, but there is a campfire near each of them.', 'Draw a rope as a fuse: from the campfire over the ground and down the narrow slot beside the pot. Then stand on the lid of the pot and wait.'],
  spawn: { x: 6, y: LEFT + 0.85 },
  exit: { x: 52, y: SHELF },
  ink: { black: 60 },
  par: 24,
  brushes: ['fineTip'],
  time: 100,
  bounds: { left: -2, right: 58, bottom: STOVE - 1, top: SHELF + 10 },
  solids: [
    yard([
      [-1, LEFT], [slot(POT), LEFT], [slot(POT), STOVE], [POT.right, STOVE], [POT.right, SHELF],
      [27, SHELF], [28, RIM], [slot(PAN), RIM], [slot(PAN), PAN.floor + STOVE], [PAN.right, PAN.floor + STOVE], [PAN.right, SHELF - 0.2],
      [PIT.left, SHELF - 0.3], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, SHELF], [57, SHELF],
    ], SHELF + 18),
    pot(POT, LEFT),
    pot(PAN, RIM),
  ],
  fires: [
    { x: 2, y: LEFT, w: 1.6 }, { x: (slot(POT) + POT.right) / 2, y: STOVE, w: POT.right - slot(POT), out: true },
    { x: 22, y: SHELF, w: 1.4 }, { x: (slot(PAN) + PAN.right) / 2, y: PAN.floor + STOVE, w: PAN.right - slot(PAN), out: true },
  ],
  blocks: [{ x: 14, y: 2.5, w: 3.8, h: 0.5, density: 14, color: STEEL, friction: 0.05 }],
  balls: [...kernels(POT.left, POT.floor, 4, 28), ...kernels(PAN.left, PAN.floor, 6.4, 36)],
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  ...outside([5, LEFT + 9, 1.2], [24, SHELF + 8, 1.3], [41, SHELF + 8.6, 1.1]),
};
