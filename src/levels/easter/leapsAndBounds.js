import { STONE } from '../../art/palette.js';
import { clouds } from '../parts.js';
import { SPRING, meadow, pit, shape, stuck } from './garden.js';

const [IN, OUT] = [7, 13]; // the first pair of holes
const SHELF = { left: 14.6, right: 19.4, y: 8 };
const GATE = 22.5;
const CLIFF = { left: 25, right: 32, y: 4.9 };
const [LOW, HIGH] = [35.5, 42];

/** What falls into a rabbit hole comes out of the other one just as fast, so a thing that is drawn high up flies high. */
export const leapsAndBounds = {
  id: 'leaps-and-bounds',
  name: 'Leaps and Bounds',
  hint: ['Things come out of a rabbit hole as fast as they fell into the other one. The scale up there wants something heavy.', 'Draw a small filled ball high over the first hole. The higher it starts, the higher it flies. Behind the gate, bounce between the holes, and drop the giant egg into one.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 49.5, y: 0 },
  ink: { black: 90 },
  par: 34,
  brushes: ['pen'],
  time: 120,
  bounds: { left: -2, right: 54, bottom: -3, top: 16 },
  theme: SPRING,
  solids: [
    meadow([[-1, 0], ...pit(IN, 0), ...pit(OUT, 0), [CLIFF.left, 0], [CLIFF.left, CLIFF.y], [CLIFF.right, CLIFF.y - 0.5], [CLIFF.right, 0], ...pit(LOW, 0), ...pit(HIGH, 0), [53, 0]], { sky: 28 }),
    shape([[SHELF.left, SHELF.y - 0.7], [SHELF.right + 0.7, SHELF.y - 0.7], [SHELF.right + 0.7, SHELF.y + 4.5], [SHELF.right, SHELF.y + 4.5], [SHELF.right, SHELF.y], [SHELF.left, SHELF.y]]),
    stuck(GATE - 0.9, 3, GATE + 0.9, 28),
  ],
  burrows: [{ a: { x: IN, y: 0 }, b: { x: OUT, y: 0, way: 1 } }, { a: { x: LOW, y: 0 }, b: { x: HIGH, y: 0, way: 1 } }],
  scales: [{ x: 17, y: SHELF.y, w: 3.6, needs: 40, lock: 'red', wire: [[SHELF.right + 0.35, SHELF.y - 0.7], [SHELF.right + 0.35, 5], [GATE - 0.9, 5]] }],
  gates: [{ x: GATE, y: 0, h: 3, lock: 'red' }],
  boulders: [{ x: 27.8, y: CLIFF.y + 0.7, r: 0.6, egg: true, color: 0xb06fd8 }],
  eggs: [{ x: 9.9, y: 5.8 }, { inside: 0 }],
  clouds: clouds([4, 11, 1.2], [29, 12, 1.1], [46, 10, 1.4]),
  crates: [{ x: 45.4, y: 0.4, size: 0.8, color: STONE }],
};
