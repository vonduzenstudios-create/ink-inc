import { GRASS } from '../art/palette.js';
import { clouds } from './parts.js';

const WATER = -0.9;
const SHORE = 9;
const FAR = 25;
const FLOOR = -5;

/** Still water, too wide to jump. Hollow shapes float and carry the player, so a few of them make stepping stones. */
export const duckPond = {
  id: 'duck-pond',
  name: 'Duck Pond',
  hint: 'You are made of ink, so stay out of the water. Hollow shapes float. Wide ones make good stepping stones.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 180 },
  par: 60,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 10 },
  water: [{ x: SHORE - 1, y: WATER, w: FAR - SHORE + 2 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: FAR + 18, y: -13 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR - 0.6, y: FLOOR },
        { x: SHORE + 0.6, y: FLOOR },
        { x: SHORE, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
  ],
  clouds: clouds([4, 6.6, 1.1], [13, 7.8, 1.4], [22, 6.4, 1.2], [31, 7.6, 1]),
};
