import { CLOUD } from '../art/palette.js';
import { glued, land } from './shapes.js';

const HILL = 3;
const HOLE = { left: 6, right: 8.2, floor: 0.4 };
const SHORE = 13;
const SEA = { water: -0.6, floor: -5 };
const GATE = { left: 30, right: 31.2, top: 6 };
const FAR = 52;
const DIP = { left: 57, right: 62, floor: -1.6 };
const SKY = 22;

/**
 * A sea with a wind that carries whatever floats to the far beach, where the basket is. Two apples start high on the
 * near shore, one of them in a hole, and a purple wall stands in the water halfway.
 */
export const appleRegatta = {
  id: 'apple-regatta',
  name: 'Apple Regatta',
  hint: ['Apples float, and the wind blows to the far shore. Send them ahead and sail after them.', 'Dig a sloping tunnel from the hole to the sea. Erase a gate in the purple wall, from below the water up to higher than your sail.'],
  spawn: { x: 1.5, y: HILL + 0.85 },
  exit: { x: 66, y: 0 },
  ink: { black: 240, glue: 24, helium: 30, whiteout: 15 },
  par: 85,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 71, bottom: SEA.floor - 1.5, top: 13 },
  water: [{ x: SHORE - 0.5, y: SEA.water, w: FAR - SHORE + 0.5, current: 1.1 }],
  winds: [{ x: 9, y: SEA.water, w: FAR - 7, h: 12, vx: 26, gust: 0.2, shelter: 0.9 }],
  solids: [
    land(
      [
        [-1, HILL], [HOLE.left, HILL], [HOLE.left, HOLE.floor + 0.4], [HOLE.right, HOLE.floor], [HOLE.right, -1.6], [SHORE - 0.8, -1.6], [SHORE, -1.6],
        [SHORE, SEA.floor], [FAR - 10, SEA.floor], [FAR - 4, -2], [FAR, 0],
        [DIP.left, 0], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0], [70, 0],
      ],
      { bottom: -12, sky: SKY },
    ),
    glued(HOLE.right, -1.6, SHORE, HILL),
    glued(GATE.left, SEA.floor, GATE.right, GATE.top),
  ],
  apples: [
    { x: 7.6, y: HOLE.floor + 0.5, r: 0.36, density: 9 },
    { x: 10.4, y: HILL + 0.5, r: 0.5, density: 9 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 4.2, h: 1.6 },
  bookmarks: [{ x: 54, y: 0 }],
  clouds: [6, 20, 38, 50, 64].map((x, i) => ({ x, y: [9, 8, 9.4, 7.6, 8.8][i], scale: [1.2, 1.4, 1.2, 1.3, 1.1][i], color: CLOUD })),
};
