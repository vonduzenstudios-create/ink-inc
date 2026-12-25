import { thornsOn } from '../shapes.js';
import { curtain, field, kernels, lid, outside, pot, slotOf, stove } from './look.js';

const LEFT = 6; // how high the ground is where it starts
const POT = { left: 12, right: 16, floor: 0 };
const STOVE = -1.9;
const SHELF = 9.6;
const PAN = { left: 30, right: 36.4, floor: SHELF - 1.9 };
const RIM = SHELF + 0.9; // so that it boils over to the right
const PIT = { left: 37.4, right: 46, floor: SHELF - 4.2 };
/** Two pots of corn over cold stoves. The first one lifts the player, and the second one boils over and fills a pit. */
export const popcorn = {
  id: 'popcorn',
  name: 'Popcorn',
  hint: ['Hot corn pops, and then it needs much more room. The stoves are cold, but there is a campfire near each of them.', 'Draw a rope as a fuse: from the campfire over the ground and down the narrow slot beside the pot. Then stand on the lid of the pot and wait.'],
  spawn: { x: 6, y: LEFT + 0.85 },
  exit: { x: 52, y: SHELF },
  ink: { black: 60 },
  par: 18,
  brushes: ['fineTip'],
  time: 100,
  bounds: { left: -2, right: 58, bottom: STOVE - 1, top: SHELF + 10 },
  solids: [
    field([
      [-1, LEFT], [slotOf(POT), LEFT], [slotOf(POT), STOVE], [POT.right, STOVE], [POT.right, SHELF],
      [27, SHELF], [28, RIM], [slotOf(PAN), RIM], [slotOf(PAN), PAN.floor + STOVE], [PAN.right, PAN.floor + STOVE], [PAN.right, SHELF - 0.2],
      [PIT.left, SHELF - 0.3], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, SHELF], [57, SHELF],
    ], SHELF + 18),
    pot(POT, LEFT + 1.4), curtain(POT, LEFT + 1.4, SHELF + 18),
    pot(PAN, RIM),
  ],
  fires: [
    { x: 2, y: LEFT, w: 1.6 }, stove(POT, STOVE),
    { x: 22, y: SHELF, w: 1.4 }, stove(PAN, PAN.floor + STOVE),
  ],
  blocks: [lid(POT, 3)],
  balls: [...kernels(POT.left, POT.floor, 4, 21), ...kernels(PAN.left, PAN.floor, 6.4, 44)],
  // A rope across would do without any corn.
  stains: [{ x: POT.left, y: 2, w: POT.right - POT.left, h: 14 }, { x: PIT.left, y: PIT.floor, w: PIT.right - PIT.left, h: 12 }],
  bookmarks: [{ x: 18, y: SHELF }],
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor, 0.5)],
  ...outside([5, LEFT + 9, 1.2], [24, SHELF + 8, 1.3], [41, SHELF + 8.6, 1.1]),
};
