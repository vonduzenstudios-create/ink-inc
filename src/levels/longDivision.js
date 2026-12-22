import { CLOUD, GRASS, STONE } from '../art/palette.js';

const NEAR = 8;
const FAR = 18;
const TOP = 6.6;
const FLOOR = -5;
const SKY = 22;

/** The way over is also the way up: a long, steep ramp that has to hold in the middle of nowhere. */
export const longDivision = {
  id: 'long-division',
  name: 'Long Division',
  hint: 'Across and up. There is nothing in between to lean on.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5, y: TOP },
  ink: { black: 120 },
  par: 40,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 15 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: FAR, y: -12 },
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
        { x: FAR, y: -12 },
        { x: FAR + 17, y: -12 },
        { x: FAR + 17, y: SKY },
        { x: FAR + 9, y: SKY },
        { x: FAR + 9, y: TOP },
        { x: FAR, y: TOP },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 3, y: 7, scale: 1.2 },
    { x: 11.5, y: 10, scale: 1.3 },
    { x: 22, y: 12, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
