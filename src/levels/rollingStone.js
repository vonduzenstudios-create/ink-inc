import { GRASS, STONE } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const CRACK = { left: 9, right: 12 };
const HILL = { x: 3.4, y: 1.3 }; // a run-up, so that the rock gets over the edge of a drawn line
const PIT = { left: 19, right: 29, floor: -4.4 };
const ROCK = 1.3;
const SEAT = 24; // where the rock comes to lie

/**
 * Coffee fills the pit, so nothing drawn can cross it, but the rock can lie in it as a stepping stone.
 * On the way there is a crack that the rock would fall into, and a bridge over that has to bear its weight.
 */
export const rollingStone = {
  id: 'rolling-stone',
  name: 'Rolling Stone',
  hint: ['Coffee washes ink away, so no drawing gets you over the wide pit. A rock would lie there nicely.', 'Bridge the crack with a few lines on top of each other, push the rock over it and into the pit, and use it as a stepping stone.'],
  spawn: { x: 1.5, y: HILL.y + 0.85 },
  exit: { x: PIT.right + 5, y: 0 },
  ink: { black: 114 },
  par: 38,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: PIT.right + 10, bottom: PIT.floor - 1.5, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: PIT.right + 17, y: -13 },
        { x: PIT.right + 17, y: 18 },
        { x: PIT.right + 9, y: 18 },
        { x: PIT.right + 9, y: 0 },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.floor + 1.7 },
        { x: SEAT + ROCK, y: PIT.floor + 1.7 },
        { x: SEAT + ROCK, y: PIT.floor },
        { x: SEAT, y: PIT.floor },
        { x: PIT.left, y: PIT.floor + 1.8 },
        { x: PIT.left, y: 0 },
        { x: CRACK.right, y: 0 },
        { x: CRACK.right, y: -9 },
        { x: CRACK.left, y: -9 },
        { x: CRACK.left, y: 0 },
        { x: CRACK.left - 1.5, y: 0 },
        { x: HILL.x + 1, y: HILL.y },
        { x: -1, y: HILL.y },
        { x: -1, y: 18 },
        { x: -8, y: 18 },
      ],
    },
  ],
  boulders: [{ x: HILL.x, y: HILL.y + ROCK, r: ROCK, color: STONE }],
  stains: [{ x: PIT.left + 0.5, y: PIT.floor, w: PIT.right - PIT.left - 1, h: 9.5 }],
  thorns: [thornsBetween(SEAT + ROCK, PIT.right, PIT.floor + 1.7, 0.8)],
  clouds: clouds([4, 7.6, 1.2], [13.5, 8.6, 1.3], [24, 8.4, 1], [34, 7.4, 1.2]),
};
