import { CLOUD, GRASS } from '../art/palette.js';

const NEAR = 8;
const FAR = 25; // much too far apart for any bridge that the ink allows
const FLOOR = -8;

/**
 * Introduces glue. Nothing drawn can reach across, but a line that sticks to a dab of glue in the
 * air is a stepping stone for as long as the glue holds. One dab gives way soon after a landing.
 */
export const craftTime = {
  id: 'craft-time',
  name: 'Craft Time',
  hint: 'A gift from the art teacher: glue. Dab some in the air, then draw a line across it with the pen. It sticks there, but a small dab doesn’t hold you for long.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 42, glue: 24 },
  par: 22,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -15 },
        { x: FAR + 18, y: -15 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 3, y: 6.8, scale: 1.1 },
    { x: 12, y: 7.8, scale: 1.4 },
    { x: 21.5, y: 6.6, scale: 1.2 },
    { x: 30, y: 7.8, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
