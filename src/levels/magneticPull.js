import { CLOUD, GRASS, STEEL, STONE } from '../art/palette.js';

const WALL = 12;
const TOP = 7;

/**
 * Introduces magnet ink. The wall is far too high to jump, but it is steel, so magnets stick to it as steps.
 * A step holds well with its leg on the wall below it, like a bracket. With the leg above it, landings tear it off.
 */
export const magneticPull = {
  id: 'magnetic-pull',
  name: 'Fridge Door',
  hint: ['That wall is steel, and magnets stick to steel.', 'Draw a big 7 with the magnet pen, its long side flat against the steel wall. The top is a shelf to stand on. Then draw a smaller one higher up.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 6, y: TOP },
  ink: { black: 12, magnet: 45 },
  par: 18,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: WALL + 11, bottom: -1, top: TOP + 7 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -8 },
        { x: WALL, y: -8 },
        { x: WALL, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 22 },
        { x: -8, y: 22 },
      ],
    },
    {
      color: STEEL,
      steel: true,
      points: [{ x: WALL, y: -8 }, { x: WALL + 0.9, y: -8 }, { x: WALL + 0.9, y: TOP }, { x: WALL, y: TOP }],
    },
    {
      color: STONE,
      points: [
        { x: WALL + 0.9, y: -8 },
        { x: WALL + 18, y: -8 },
        { x: WALL + 18, y: 22 },
        { x: WALL + 10, y: 22 },
        { x: WALL + 10, y: TOP },
        { x: WALL + 0.9, y: TOP },
      ],
    },
  ],
  clouds: [
    { x: 3, y: 8, scale: 1.2 },
    { x: 8, y: 12, scale: 1 },
    { x: 18, y: 13.5, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
