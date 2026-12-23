import { GRASS, STONE } from '../art/palette.js';
import { box, clouds } from './parts.js';

const WALL = 12;
const TOP = 6; // from the ground the player reaches ledges a little over 4 m up
const SKY = 26;

/** The first closed shape: a box to stand on. The wall is too high from the ground, and in reach from anything about 2 m tall. */
export const stepUp = {
  id: 'step-up',
  name: 'Step Up',
  hint: 'The wall is just too high. End a line where it began and you have a box, which is good to stand on. Jump and hold toward a ledge to grab it, then press Up.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 4, y: TOP },
  ink: { black: 60 },
  par: 20,
  brushes: ['pen'],
  time: 45,
  bounds: { left: -2, right: WALL + 9, bottom: -1.5, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: WALL, y: -9 },
        { x: WALL, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    { color: STONE, points: box(WALL, -9, WALL + 8, TOP) },
    { color: STONE, points: box(WALL + 8, -9, WALL + 16, SKY) },
  ],
  clouds: clouds([4, 8.2, 1.2], [10.5, 10.4, 1], [16.5, 10.8, 1.3]),
};
