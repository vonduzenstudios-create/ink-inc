import { bed } from './land.js';
import { clouds } from './parts.js';
import { icicle, snowfield, stuck } from './winter.js';

const PITS = [{ left: 9, right: 14, floor: -3 }, { left: 22, right: 27, floor: -5.4 }, { left: 35, right: 46, floor: -4.5 }];
const ROOF = 12; // where the ice hangs from
const WATER = 1.6; // how far the last pond lies below the ground

const middle = ({ left, right }) => (left + right) / 2;

/** Blocks of ice hang over the pits. Cut through their necks and they fall in: as a plug, as a pile of two, and at last as rafts. */
export const icicles = {
  id: 'icicles',
  name: 'Icicles',
  hint: ['No pens today, only correction fluid. Those big blocks of ice hang by a thin neck.', 'Cut through the neck of an icicle, and it falls into the pit below. The deep pit takes two, one on top of the other.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 54, y: 0 },
  ink: { whiteout: 24 },
  par: 12,
  brushes: [],
  time: 75,
  bounds: { left: -2, right: 59, bottom: -7, top: 16 },
  water: [{ x: PITS[2].left - 0.5, y: -WATER, w: PITS[2].right - PITS[2].left + 1 }],
  solids: [
    snowfield([
      [-1, 0], ...PITS.slice(0, 2).flatMap(({ left, right, floor }) => [[left - 0.3, 0], [left, -0.5], [left, floor], [right, floor], [right, -0.5], [right + 0.3, 0]]),
      [PITS[2].left, 0], [PITS[2].left, PITS[2].floor], [PITS[2].right, PITS[2].floor], [PITS[2].right, -1.2], [PITS[2].right + 3, 0], [58, 0],
    ], { sky: 26, bottom: -14 }),
    stuck(5, ROOF, 46, 1, { permanent: true }),
    icicle(middle(PITS[0]), ROOF, 4.68, 2.6),
    icicle(middle(PITS[1]) - 0.01, ROOF, 4.68, 2.4),
    icicle(38, ROOF, 3.6, 1.8),
    icicle(42.6, ROOF, 3.6, 1.8),
  ],
  thorns: PITS.slice(0, 2).map(({ left, right, floor }) => bed(left, right, floor, 0.8)),
  clouds: clouds([4, 9, 1], [18, 7, 1.1], [31, 8, 1.2], [54, 8.5, 1.1]),
  holiday: { snow: 0.4, snowmen: [{ x: 57, y: 0, h: 2.4, way: -1 }, { x: 30.5, y: 0, h: 2, scarf: 0x4f8fd8 }], lights: [[[5.5, ROOF], [12, ROOF], [18, ROOF], [25, ROOF], [32, ROOF], [40, ROOF], [50.5, ROOF]]] },
};
