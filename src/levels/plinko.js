import { GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';
import { clouds } from './parts.js';
import { heap } from './toys.js';

const TRAY = { left: 5, right: 14.4, y: 10.2, deep: 0.7 };
const PIT = { left: 17, right: 25, floor: -3.2 };

/** The pegs that the balls fall through, in rows that are shifted by half a step. */
const pegs = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: row % 2 ? 4 : 5 }, (_, i) => {
    const [x, y, r] = [PIT.left - 0.4 + (row % 2 ? 1.05 : 0) + i * 2.1, 8.4 - row * 1.7, 0.32];
    return { color: STONE, superglue: true, points: [{ x, y: y - r }, { x: x + r, y }, { x, y: y + r }, { x: x - r, y }] };
  }));

/** A tray full of balls. Tip the page and they rattle down through the pegs into the pit. */
export const plinko = {
  id: 'plinko',
  name: 'Plinko',
  hint: ['One drop of ink won’t get you over that pit. But look at all those balls up there.', 'Hold E until the balls have rattled down into the pit. Then let go and walk over them.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: PIT.right + 6, y: 0 },
  ink: { black: 1 },
  par: 1,
  brushes: ['pen'],
  tilt: true,
  time: 60,
  bounds: { left: -2, right: PIT.right + 11, bottom: PIT.floor - 1, top: 15 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [PIT.right + 10, 0]], { sky: 24, bottom: -11 }) },
    {
      color: STONE, superglue: true,
      points: [
        { x: TRAY.left - 0.6, y: TRAY.y - 0.6 }, { x: TRAY.right, y: TRAY.y - 0.6 }, { x: TRAY.right + 1.6, y: TRAY.y - 0.45 }, { x: TRAY.right + 1.6, y: TRAY.y + 0.28 },
        { x: TRAY.right, y: TRAY.y }, { x: TRAY.left, y: TRAY.y }, { x: TRAY.left, y: TRAY.y + 4 }, { x: TRAY.left - 0.6, y: TRAY.y + 4 },
      ],
    },
    // Walls that keep the balls over the pit.
    { color: STONE, superglue: true, points: box(PIT.right + 0.4, 2.6, 0.6, 9) },
    ...pegs,
  ],
  balls: heap(TRAY.left + 0.05, TRAY.y + 0.02, 9, 5, 0.47),
  thorns: [bed(PIT.left, PIT.right, PIT.floor, 0.8)],
  clouds: clouds([1, 7, 1], [31, 9, 1.3]),
};
