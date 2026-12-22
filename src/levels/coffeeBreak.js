import { CLOUD, GRASS, STONE } from '../art/palette.js';

const NEAR = 8;
const FAR = 29;
const TOP = 5;
const FLOOR = -7;
const SKY = 24;

/** Glued stepping stones again, but coffee leaves only a few places for them, and they lead upward. */
export const coffeeBreak = {
  id: 'coffee-break',
  name: 'Coffee Break',
  hint: 'Coffee washes ink away, so choose where your steps go. More glue holds you for longer.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5, y: TOP },
  ink: { black: 48, glue: 42 },
  par: 30,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 15 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: FAR, y: -14 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      points: [
        { x: FAR, y: -14 },
        { x: FAR + 17, y: -14 },
        { x: FAR + 17, y: SKY },
        { x: FAR + 9, y: SKY },
        { x: FAR + 9, y: TOP },
        { x: FAR, y: TOP },
      ],
    },
  ],
  stains: [
    { x: 14, y: -3, w: 4, h: 6.6 },
    { x: 21.6, y: -1.5, w: 4, h: 7.6 },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 3, y: 7, scale: 1.2 },
    { x: 13, y: 9.5, scale: 1.3 },
    { x: 24, y: 11.5, scale: 1.1 },
    { x: 33.5, y: 10.5, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
