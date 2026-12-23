import { GRASS, STONE } from '../art/palette.js';
import { clouds } from './parts.js';

const WALL = 11;
const TOP = 12;
const SKY = 32;

/** Straight up. Coffee on the floor keeps towers from being built, so the way up is a few shelves that hang in glue. */
export const shelfLife = {
  id: 'shelf-life',
  name: 'Shelf Life',
  hint: 'Coffee on the floor, so nothing can stand below the wall. Shelves don’t have to stand. Glue holds them up.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 5, y: TOP },
  ink: { black: 60, glue: 120 },
  par: 68,
  brushes: ['pen', 'marker'],
  time: 75,
  bounds: { left: -2, right: WALL + 10, bottom: -1.5, top: TOP + 7 },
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
    {
      color: STONE,
      points: [
        { x: WALL, y: -9 },
        { x: WALL + 17, y: -9 },
        { x: WALL + 17, y: SKY },
        { x: WALL + 9, y: SKY },
        { x: WALL + 9, y: TOP },
        { x: WALL, y: TOP },
      ],
    },
  ],
  stains: [{ x: 2.4, y: -0.5, w: WALL - 2.4, h: 2.6 }],
  clouds: clouds([2.6, 6.2, 1.1], [3.4, 13.6, 1.3], [16.5, 16.8, 1.2]),
};
