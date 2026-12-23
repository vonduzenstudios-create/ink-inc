import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, glued, yard } from './shapes.js';

const RIGHT = 36;
const UP = 6; // the upper floor
const THICK = 0.6;
const LANDING = 3.2; // at the top of the steps
const FIRESIDE = 3.7;
const DIP = { left: 16, right: 19.6, bottom: -1.4 };
const WALL = { left: 14, right: 15, door: 2.7 }; // between the two rooms downstairs
const STEPS = { low: 23, high: 25.4 };
const HATCH = { near: { left: 16.3, right: 19.3 }, far: { left: 28, right: 31 } }; // in the upper floor
const SLIT = 0.5; // under two walls, with room for a line, but not for an apple or the player
const SCREEN = { left: 20.8, right: 21.5 }; // upstairs
const GUARD = { left: 31.8, right: 32.4 }; // before the fire at the top of the steps
const JUNK = { w: 1.3, h: 1.25, columns: 3, rows: 3 };
const DOOR = { w: 1.2, h: 1.25 };

const wood = (x, y, w, h, density) => ({ x, y: y + h / 2, w, h, density, color: WOOD, burns: true });
const trapdoor = ({ left, right }) => wood((left + right) / 2, UP + 0.01, right - left + 1.2, 0.7, 70);

/**
 * A house with a hearth in three of its rooms. Wood is in the way everywhere: in the door, at the top of the steps
 * and under the last apple. The door to leave by is back where it all starts.
 */
export const houseWarming = {
  id: 'house-warming',
  name: 'House Warming',
  hint: [
    'Three apples are upstairs, the basket is next door, and wood is in the way everywhere. Luckily the house is well heated.',
    'Burn the woodpile to get through the door, then burn the post at the top of the steps, with the trapdoor on it, and climb up. Upstairs, push one apple down the hole, and send a line under the purple wall to the last trapdoor.',
  ],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 3.2, y: 0 },
  ink: { black: 54 },
  par: 24,
  brushes: ['pen'],
  time: 180,
  bounds: { left: -2, right: RIGHT + 1, bottom: DIP.bottom - 1, top: UP + 6 },
  fires: [{ x: 6.6, y: 0, w: 1.2 }, { x: 33.6, y: FIRESIDE, w: 1.2 }, { x: 24.6, y: UP, w: 1.4 }],
  solids: [
    yard([
      [-1, 0], [DIP.left, 0], [DIP.left, DIP.bottom], [DIP.right, DIP.bottom], [DIP.right, 0],
      [STEPS.low, 0], [STEPS.low, 1.6], [STEPS.high, 1.6], [STEPS.high, LANDING], [30.6, LANDING], [GUARD.left, FIRESIDE], [RIGHT, FIRESIDE], // apples roll back from the wall
    ], 20),
    ...[[-1, HATCH.near.left], [HATCH.near.right, HATCH.far.left], [HATCH.far.right, RIGHT]]
      .map(([left, right]) => ({ color: STONE, superglue: true, points: box(left, UP - THICK, right, UP) })),
    glued(WALL.left, WALL.door, WALL.right, UP - THICK),
    glued(SCREEN.left, UP + SLIT, SCREEN.right, 20),
    glued(GUARD.left, FIRESIDE + SLIT, GUARD.right, UP - THICK),
  ],
  blocks: [
    ...[0, 1].map((i) => wood((WALL.left + WALL.right) / 2, i * (DOOR.h + 0.01) + 0.01, DOOR.w, DOOR.h, 90)),
    ...Array.from({ length: JUNK.rows * JUNK.columns }, (_, i) =>
      wood(10.4 + (i % JUNK.columns) * (JUNK.w + 0.06), Math.floor(i / JUNK.columns) * (JUNK.h + 0.01) + 0.01, JUNK.w, JUNK.h, 60)),
    ...[0, 1].map((i) => wood(29.5, LANDING + i * 1.4 + 0.01, 1.1, 1.38, 90)), // a post under the trapdoor
    trapdoor(HATCH.near),
    trapdoor(HATCH.far),
  ],
  apples: [
    { x: 17.8, y: UP + 1.17, r: 0.45 },
    { x: 29.5, y: UP + 1.17, r: 0.45 },
    { x: 32.4, y: UP + 0.46, r: 0.45 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.bottom, w: DIP.right - DIP.left - 0.2, h: 1.4 },
  clouds: clouds([[3, 10, 1.2], [14, 10.4, 1.3], [30, 9.6, 1.1]]),
};
