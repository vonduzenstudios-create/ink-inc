import { STONE } from '../../art/palette.js';
import { clouds } from '../parts.js';
import { meadow, pit, shape, stuck, withTrees } from './garden.js';

const [IN, OUT] = [7, 13]; // the first pair of holes
const SHELF = { left: 15.3, right: 20, y: 8 };
const GATE = 22.5;
const CLIFF = { left: 30.5, right: 38, y: 5.4 };
const [LOW, HIGH] = [41.2, 47];
const WALL = { left: 50.4, right: 51.6, y: 4.5 }; // too high for a jump from the ground, but not for a leap out of a hole

/** What falls into a rabbit hole comes out of the other one just as fast, so a thing that is drawn high up flies high. */
export const leapsAndBounds = {
  id: 'leaps-and-bounds',
  name: 'Leaps and Bounds',
  hint: ['Things come out of a rabbit hole as fast as they fell into the other one. The scale up there wants something heavy.', 'Draw a small filled ball high over the first hole. The higher it starts, the higher it flies. Later, step off the cliff into the hole yourself, and hold right.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 56, y: 0 },
  ink: { black: 90 },
  par: 34,
  brushes: ['pen', 'marker'],
  time: 120,
  bounds: { left: -2, right: 60, bottom: -3, top: 17 },
  theme: withTrees([3.6, 0, 1.2], [26.6, 0, 1.5], [32.2, CLIFF.y, 1.2], [54, 0, 1.4]),
  solids: [
    meadow([[-1, 0], ...pit(IN, 0), ...pit(OUT, 0), [CLIFF.left, 0], [CLIFF.left, CLIFF.y], [CLIFF.right, CLIFF.y], [CLIFF.right, 0], ...pit(LOW, 0), ...pit(HIGH, 0), [WALL.left, 0], [WALL.left, WALL.y], [WALL.right, WALL.y], [WALL.right, 0], [59, 0]], { sky: 28 }),
    shape([[SHELF.left, SHELF.y - 0.7], [SHELF.right + 0.7, SHELF.y - 0.7], [SHELF.right + 0.7, SHELF.y + 4.5], [SHELF.right, SHELF.y + 4.5], [SHELF.right, SHELF.y], [SHELF.left, SHELF.y]]),
    stuck(GATE - 0.9, 3, GATE + 0.9, 28),
  ],
  burrows: [{ a: { x: IN, y: 0 }, b: { x: OUT, y: 0, way: 1 } }, { a: { x: LOW, y: 0 }, b: { x: HIGH, y: 0, way: 1 } }],
  scales: [{ x: 17.7, y: SHELF.y, w: 3.6, needs: 40, lock: 'red', wire: [[SHELF.right + 0.35, SHELF.y - 0.7], [SHELF.right + 0.35, 5], [GATE - 0.9, 5]] }],
  gates: [{ x: GATE, y: 0, h: 3, lock: 'red' }],
  boulders: [{ x: 34.6, y: CLIFF.y + 0.71, r: 0.7, egg: true, color: 0xb06fd8 }],
  eggs: [{ x: IN, y: 4.2 }, { inside: 0, y: 0.6 }, { x: 48.7, y: 4.4 }],
  clouds: clouds([4, 11, 1.2], [34, 12, 1.1], [50, 10, 1.4]),
};
