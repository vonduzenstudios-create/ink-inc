import { GRASS } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const HIGH = 7.5;
const LIP = 15.5; // where the hill ends in the air
const ISLAND = { left: 17, right: 24 };
const FAR = 28.5;
const LOW = -3; // the island and the far side
const FLOOR = -7;

/** The hill makes the apple so fast that it flies right over the basket. It needs something to bump into, and there is nothing there to hold that up. */
export const backstop = {
  id: 'backstop',
  name: 'Backstop',
  hint: ['The apple picks up speed on the hill and flies right past the basket. Something should stop it.', 'Glue a wall in the air behind the basket. The apple bumps into it and drops in.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: FAR + 5.5, y: LOW },
  ink: { black: 48, glue: 72 },
  par: 40,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 15 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: FAR + 18, y: -13 },
        { x: FAR + 18, y: 20 },
        { x: FAR + 10, y: 20 },
        { x: FAR + 10, y: LOW },
        { x: FAR, y: LOW },
        { x: FAR, y: FLOOR },
        { x: ISLAND.right, y: FLOOR },
        { x: ISLAND.right, y: LOW },
        { x: ISLAND.left, y: LOW },
        { x: ISLAND.left, y: FLOOR },
        { x: LIP, y: FLOOR },
        { x: LIP, y: 3.2 },
        { x: LIP - 1.5, y: 3.1 },
        { x: LIP - 3, y: 3.4 },
        { x: LIP - 5, y: 4.4 },
        { x: LIP - 7, y: 5.9 },
        { x: LIP - 8.6, y: 7.05 },
        { x: LIP - 10, y: HIGH },
        { x: -1, y: HIGH },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
  ],
  apples: [{ x: 4, y: HIGH + 0.5, r: 0.5 }],
  basket: { x: 19.6, y: LOW, w: 3.4, h: 1.4 },
  thorns: [thornsBetween(LIP, ISLAND.left, FLOOR), thornsBetween(ISLAND.right, FAR, FLOOR)],
  clouds: clouds([3.4, 12, 1.2], [15, 9.8, 1.3], [26, 7.4, 1.1], [33, 9, 1]),
};
