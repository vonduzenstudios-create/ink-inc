import { yard } from '../shapes.js';
import { haunted, wall } from './parts.js';

const VAT = { left: 8, right: 11, floor: -5, rim: -0.9 };
const TABLE = { x: 17.6, w: 3.6, y: -3.3 };
const SHELF = { left: 26, right: 31, y: 5.8 };

/** A mad laboratory: the creature on the table still needs a heart, which floats in a vat of slime, and a brain, which waits on a shelf. */
export const itsAlive = {
  id: 'its-alive',
  name: 'It’s Alive!',
  hint: ['The creature is nearly done. All it needs is a heart and a brain. Bring both to the operating table.', 'Fill the vat with slime until the heart floats over the rim. Then draw a slope from the high shelf down to the table and push the brain onto it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 38, y: 0 },
  ink: { black: 60, watercolor: 60 },
  par: 25,
  brushes: ['pen', 'marker'],
  time: 90,
  theme: haunted({
    creature: { x: TABLE.x, y: TABLE.y },
    moon: { x: 7, y: 10, r: 1.8 },
    webs: [{ x: SHELF.left + 0.1, y: SHELF.y - 0.6, r: 1.6 }],
  }),
  bounds: { left: -2, right: 41, bottom: -9, top: 13 },
  water: [{ x: VAT.left, y: VAT.floor + 1.1, w: VAT.right - VAT.left }],
  winds: [{ x: 5.4, y: VAT.rim - 0.8, w: 12, h: 5, vx: 32 }],
  solids: [
    yard([
      [-1, 0], [VAT.left, 0], [VAT.left, VAT.floor], [VAT.right, VAT.floor], [VAT.right, VAT.rim - 1], [VAT.right + 2.4, VAT.rim], [TABLE.x - 2.2, -1.5], [TABLE.x - 2.2, TABLE.y],
      [TABLE.x + 2.2, TABLE.y], [TABLE.x + 2.2, -7], [28, -7], [28, -4.8], [TABLE.x + 3.1, -4.8], [TABLE.x + 3.1, 1.2], [TABLE.x + 4.4, 1.2], [TABLE.x + 5.2, 0], [40, 0],
    ], 24),
    wall(SHELF.left, SHELF.y - 0.6, SHELF.right, SHELF.y),
    wall(SHELF.left - 1.3, SHELF.y - 0.6, SHELF.left, SHELF.y - 0.36), // a line that lies on it is flush with the shelf
    wall(32.4, 0, 34.4, 2.9),
  ],
  apples: [{ x: 9.5, y: VAT.floor + 1.2, r: 0.55, density: 4, color: 0xf7a8bd, costume: 'heart' }, { x: 27.5, y: SHELF.y + 0.56, r: 0.55, density: 26, color: 0xf2a0c4, costume: 'brain' }],
  basket: { x: TABLE.x, y: TABLE.y, w: TABLE.w, h: 1.6 },
};
