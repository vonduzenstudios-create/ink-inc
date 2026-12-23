import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const BLUE = 5.5;
const SCALE = 9.6;
const DIP = -0.7; // the scale lies in it, so that the rock stops there
const SHELF = { left: 15, right: 21.5, y: 3.4 };
const RED = 26;
const LEDGE = { x: 33.5, y: 2.6 };
const ROCK = 0.85;

/**
 * Introduces scales. The weight for the red one can be drawn, and it opens the way to a rock. That has to come all the
 * way back to the blue scale, where coffee washes every drawing away.
 */
export const deadWeight = {
  id: 'dead-weight',
  name: 'Dead Weight',
  hint: ['A gate stays open for as long as enough weight lies on the scale of its color. You alone are too light.', 'Fill a box on the red scale with the paint bucket. Behind the red gate is a rock. Coffee doesn’t bother rocks, so roll it back to the blue scale.'],
  spawn: { x: 13.6, y: 0.85 },
  exit: { x: 1.8, y: 0 },
  ink: { black: 138 },
  par: 46,
  brushes: ['pen'],
  time: 110,
  bounds: { left: -2, right: 42, bottom: -3, top: 11 },
  solids: [
    // The ledge rises to the wall, so that the rock always rolls back.
    yard([[-1, 0], [SCALE - 1.6, 0], [SCALE - 1.6, DIP], [SCALE + 1.6, DIP], [SCALE + 1.6, 0], [LEDGE.x - 5, 0], [LEDGE.x, LEDGE.y], [37.4, LEDGE.y], [41, LEDGE.y + 1.4]], 20),
    { color: STONE, superglue: true, points: box(BLUE - 0.9, 2.8, BLUE + 0.9, 20) },
    { color: STONE, superglue: true, points: box(SHELF.left, SHELF.y - 0.7, SHELF.right, SHELF.y) },
    { color: STONE, superglue: true, points: box(RED - 0.9, 2.8, RED + 0.9, 20) },
  ],
  gates: [{ x: BLUE, y: 0, h: 2.8, lock: 'blue' }, { x: RED, y: 0, h: 2.8, lock: 'red' }],
  scales: [
    { x: SCALE, y: DIP, w: 2.4, needs: 150, lock: 'blue', wire: [[SCALE - 1.9, -0.65], [BLUE, -0.65], [BLUE, -0.1]] },
    { x: 18.2, y: SHELF.y, needs: 90, lock: 'red', wire: [[SHELF.right, SHELF.y - 0.35], [RED, SHELF.y - 0.35]] },
  ],
  boulders: [{ x: 36, y: LEDGE.y + ROCK, r: ROCK, color: STONE }],
  stains: [{ x: SCALE - 2.3, y: DIP - 0.4, w: 4.6, h: 9 }],
  clouds: clouds([[13, 8.6, 1.2], [21, 7.4, 1], [34, 8.6, 1.3]]),
};
