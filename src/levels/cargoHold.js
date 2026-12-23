import { STONE, WOOD } from '../art/palette.js';
import { box, yard } from './shapes.js';

const RIGHT = 33;
const DECKS = { top: 10.4, middle: 5.2, thick: 0.6 };
const HATCH = { top: { left: 22, right: 25 }, middle: { left: 12, right: 15 } };
const BRIDGE = { right: 7, y: DECKS.top + 1.5 }; // where the captain stands, out of the way of the cargo
const STOP = { left: 17.4, right: 18, gap: 1.05 }; // hangs over the middle deck: apples fit under it, cargo doesn't
const LOCKER = { left: 6.5, right: 7.1, y: 2.4 }; // the wall around the third apple
const DIP = { left: 27, bottom: -1.5 };
const CARGO = { w: 6.6, h: 1.3 }; // over twice a hatch wide, or it falls in

const deck = (y, hatch) => [[-1, hatch.left], [hatch.right, RIGHT]].map(([left, right]) => ({ color: WOOD, superglue: true, points: box(left, y - DECKS.thick, right, y) }));
const cargo = (y, { left, right }) => ({ x: (left + right) / 2, y: y + CARGO.h / 2 + 0.01, ...CARGO, density: 45, color: STONE });

/**
 * A ship with three decks, seen from the side. The cargo lies on the hatches and slides off when the ship rolls. Then
 * the apples can roll down from deck to deck, but one is locked in at the bottom, so the player has to go down
 * there, and find a way back up to the door.
 */
export const cargoHold = {
  id: 'cargo-hold',
  name: 'Cargo Hold',
  hint: [
    'Three apples belong in the basket at the bottom of the ship. The cargo lies on the hatches, and one apple is locked in.',
    'E clears the upper hatch and Q the lower one, and the apples roll after it. Go down, erase the wall of the locker, and tip the ship to the right. Then build your way back up.',
  ],
  spawn: { x: 1.5, y: BRIDGE.y + 0.85 },
  exit: { x: 4.5, y: BRIDGE.y },
  ink: { black: 60, glue: 45, whiteout: 6 },
  par: 45,
  brushes: ['fineTip', 'pen'],
  time: 240,
  tilt: true,
  bounds: { left: -2, right: RIGHT + 1, bottom: DIP.bottom - 1, top: BRIDGE.y + 4.5 },
  permanent: [{ x: -1, y: DECKS.middle - 1, w: RIGHT + 1, h: 12 }, { x: -1, y: -3, w: RIGHT + 1, h: 3.05 }],
  solids: [
    yard([[-1, 0], [DIP.left, 0], [DIP.left, DIP.bottom], [RIGHT, DIP.bottom]], 26),
    ...deck(DECKS.top, HATCH.top),
    ...deck(DECKS.middle, HATCH.middle),
    { color: WOOD, superglue: true, points: box(-1, DECKS.top, BRIDGE.right, BRIDGE.y) },
    { color: STONE, superglue: true, points: box(STOP.left, DECKS.middle + STOP.gap, STOP.right, DECKS.top - DECKS.thick) },
    { color: STONE, superglue: true, points: box(LOCKER.left, 0, LOCKER.right, LOCKER.y) },
  ],
  blocks: [cargo(DECKS.top, HATCH.top), cargo(DECKS.middle, HATCH.middle)],
  apples: [{ x: 12, y: DECKS.top + 0.46, r: 0.45 }, { x: 27, y: DECKS.middle + 0.46, r: 0.45 }, { x: 2.5, y: 0.46, r: 0.45 }],
  basket: { x: (DIP.left + RIGHT) / 2, y: DIP.bottom, w: RIGHT - DIP.left - 0.2, h: 1.5 },
};
