import { APPLE, WOOD } from '../art/palette.js';
import { room, stuck } from './indoors.js';

const POT = { left: 9.4, right: 16.2, floor: -7.9, water: -7.5 };
const SIDE = { left: 7.2, right: 8.5 }; // where there is room beside the present
const GATE = 20.4;

/** The stand of the tree is a deep shaft with a key at the bottom, and a present that floats. Water poured in beside it brings both up again. */
export const thirstyTree = {
  id: 'thirsty-tree',
  name: 'Thirsty Tree',
  hint: ['The tree wants water, and you want the key at the bottom of its stand. How will you get back up?', 'Drop down onto the present and take the key. Then paint water down the left side, a little at a time. It gets under the present and carries you up.'],
  spawn: { x: 1.5, y: 1.45 },
  exit: { x: 24.2, y: 0 },
  ink: { watercolor: 130 },
  par: 65,
  brushes: [],
  time: 160,
  bounds: { left: -2, right: 29, bottom: POT.floor - 1, top: 14 },
  holiday: { indoors: true },
  water: [{ x: SIDE.left, y: POT.water, w: POT.right - SIDE.left }],
  solids: [
    room([[-1, 0.6], [4, 0.6], [SIDE.left, 0], [SIDE.left, POT.floor], [POT.right, POT.floor], [POT.right, 0], [28, 0]], 22, POT.floor - 7),
    // Water that is poured in lands on this first, or it would hit the present from below.
    { color: WOOD, superglue: true, points: [{ x: SIDE.left - 0.2, y: -3.3 }, { x: SIDE.right, y: -4.1 }, { x: SIDE.right, y: -3.7 }, { x: SIDE.left - 0.2, y: -2.9 }] },
    // The present stands on these, so that water gets under it.
    ...[POT.left + 0.9, POT.right - 1.3].map((x) => stuck(x, POT.floor, x + 0.4, POT.water + 0.15)),
    stuck(GATE - 0.9, 3, GATE + 0.9, 22),
  ],
  blocks: [{ x: 12.8, y: POT.water + 1.46, w: 6.4, h: 2.6, density: 4, color: APPLE, gift: true }],
  keys: [{ x: 14.4, y: POT.water + 4.5, lock: 'red' }],
  gates: [{ x: GATE, y: 0, h: 3, lock: 'red' }],
  trees: [{ x: 12.8, y: 0, h: 14, roots: -POT.floor }],
};
