import { CLOUD, GRASS, STONE } from '../art/palette.js';

const SHORE = 6;
const WALL = 15;
const WATER = -1;
const FLOOR = -3.4;
const TOP = 4;
const SKY = 22;

/** The pond is too low to get up the wall behind it. More water lifts it, and whatever floats on it. */
export const highTide = {
  id: 'high-tide',
  name: 'High Tide',
  hint: 'The pond could use a little more water.',
  spawn: { x: 1.5, y: 1.85 },
  exit: { x: WALL + 5, y: TOP },
  ink: { black: 36, watercolor: 72 },
  par: 36,
  brushes: ['pen'],
  time: 120,
  bounds: { left: -2, right: WALL + 10, bottom: FLOOR - 1, top: 13 },
  water: [{ x: SHORE - 2, y: WATER, w: WALL - SHORE + 2 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -11 },
        { x: WALL, y: -11 },
        { x: WALL, y: FLOOR },
        { x: SHORE, y: FLOOR },
        { x: SHORE, y: 1 },
        { x: -1, y: 1 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      points: [
        { x: WALL, y: -11 },
        { x: WALL + 17, y: -11 },
        { x: WALL + 17, y: SKY },
        { x: WALL + 9, y: SKY },
        { x: WALL + 9, y: TOP },
        { x: WALL, y: TOP },
      ],
    },
  ],
  clouds: [
    { x: 3, y: 8, scale: 1.2 },
    { x: 11, y: 9.4, scale: 1.4 },
    { x: 19.5, y: 10, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
