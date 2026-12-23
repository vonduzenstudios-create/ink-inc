import { GRASS, STONE, WOOD } from '../art/palette.js';
import { box, clouds, thornsBetween } from './parts.js';

const NEAR = 9;
const FAR = 14;
const FLOOR = -5;
const WALL = 26;
const TOP = 6;
const CRATE = 2.1;
const SLOT = { w: 1.4, deep: 0.3 }; // the ground is lower along the gap, so that a line lies flush there

/** Coffee keeps every drawing away from the wall, so the step has to be the crate. It only gets there over a bridge that bears its weight and the player's. */
export const movingDay = {
  id: 'moving-day',
  name: 'Moving Day',
  hint: ['Nothing drawn lasts in front of that wall. The crate doesn’t mind coffee.', 'The crate is heavy, so bridge the gap with the marker. Push the crate over it, up to the wall, and climb on top.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 4, y: TOP },
  ink: { black: 90 },
  par: 30,
  brushes: ['pen', 'marker'],
  time: 75,
  bounds: { left: -2, right: WALL + 9, bottom: FLOOR - 1, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: WALL, y: -12 },
        { x: WALL, y: 0 },
        { x: FAR + SLOT.w, y: 0 },
        { x: FAR + SLOT.w, y: -SLOT.deep },
        { x: FAR, y: -SLOT.deep },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: -SLOT.deep },
        { x: NEAR - SLOT.w, y: -SLOT.deep },
        { x: NEAR - SLOT.w, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
    { color: STONE, points: box(WALL, -12, WALL + 8, TOP) },
    { color: STONE, points: box(WALL + 8, -12, WALL + 16, 20) },
  ],
  crates: [{ x: 4.6, y: CRATE / 2, size: CRATE, density: 14, color: WOOD }],
  stains: [{ x: WALL - 6.5, y: -0.4, w: 9, h: 11 }],
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([4, 7.6, 1.2], [13, 9, 1.3]),
};
