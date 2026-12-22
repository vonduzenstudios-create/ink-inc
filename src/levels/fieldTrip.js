import { CLOUD, GRASS } from '../art/palette.js';

const NEAR = 9;
const FAR = 37;
const FLOOR = -7;
const TOP = 3;
const SKY = 26;

/** A balloon only goes up, but the wind blows across. */
export const fieldTrip = {
  id: 'field-trip',
  name: 'Field Trip',
  hint: 'The wind is going your way.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: TOP },
  ink: { black: 54, helium: 36 },
  par: 30,
  brushes: ['fineTip', 'pen'],
  time: 105,
  bounds: { left: -2, right: FAR + 13, bottom: FLOOR - 1, top: 16 },
  winds: [{ x: 4, y: FLOOR, w: FAR + 1, h: 24, vx: 7, gust: 0.15, shelter: 0 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: FAR + 20, y: -14 },
        { x: FAR + 20, y: SKY },
        { x: FAR + 12, y: SKY },
        { x: FAR + 12, y: TOP },
        { x: FAR, y: TOP },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 4, y: 8, scale: 1.2 },
    { x: 14, y: 11, scale: 1.4 },
    { x: 25, y: 9.4, scale: 1.1 },
    { x: 35, y: 12, scale: 1.4 },
    { x: 45, y: 10.4, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
