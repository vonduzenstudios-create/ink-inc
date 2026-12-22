import { CLOUD, GRASS, STONE } from '../art/palette.js';

const LIP = 12;
const FAR = 19;
const PIT = -4;
const PEG = { x: 13.6, y: 4.6, size: 1 };
const SHELF = 6.5; // the ceiling over the books
const COVERS = [0xd8475b, 0x4f8fd8, 0x4fae4a, 0xe0913a, 0x9a8fd0];
const books = Array.from({ length: 7 }, (_, i) => ({
  x: FAR + 1.75 + [0, 0.1, -0.12, 0.05, -0.05, 0.12, 0][i],
  y: 0.46 + i * 0.91,
  w: 2.9, h: 0.9, density: 34, color: COVERS[i % 5], book: true,
}));

/**
 * A stack of books, about 90 kg each, blocks the way from just beyond a gap up to the ceiling. The
 * whole stack is too heavy to push, but the books are only as tight as their friction, and those that
 * end up in the gap fill it. The ceiling over the gap is higher, to have something to hang things from.
 */
export const bookFort = {
  id: 'book-fort',
  name: 'Book Fort',
  hint: ['Those books weigh more than you do. A tight line of the fine tip (3) is stronger than you are.', 'Tie a tight line from the top book to the ground on this side. Pull off one book after another, and they fill the gap.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 31, y: 0 },
  ink: { black: 50, helium: 8 },
  brushes: ['fineTip', 'pen', 'marker'],
  time: 200,
  bounds: { left: -2, right: 36, bottom: PIT - 1, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -11 }, { x: 42, y: -11 }, { x: 42, y: 19 }, { x: 35, y: 19 }, { x: 35, y: 0 },
        { x: FAR, y: 0 }, { x: FAR, y: PIT }, { x: LIP, y: PIT }, { x: LIP, y: 0 },
        { x: -1, y: 0 }, { x: -1, y: 19 }, { x: -8, y: 19 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: FAR - 0.5, y: SHELF }, { x: 27, y: SHELF }, { x: 27, y: 19 }, { x: 5, y: 19 }, { x: 5, y: 11 }, { x: FAR - 0.5, y: 11 },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: PEG.x, y: PEG.y }, { x: PEG.x + PEG.size, y: PEG.y },
        { x: PEG.x + PEG.size, y: PEG.y + PEG.size }, { x: PEG.x, y: PEG.y + PEG.size },
      ],
    },
  ],
  thorns: [{ points: [{ x: LIP + 0.1, y: PIT }, { x: FAR - 0.1, y: PIT }], height: 1 }],
  blocks: books,
  clouds: [{ x: 6, y: 8, scale: 1.2, color: CLOUD }, { x: 31, y: 9, scale: 1.1, color: CLOUD }],
};
