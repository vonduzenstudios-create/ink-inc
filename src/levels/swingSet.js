import { CLOUD, GRASS } from '../art/palette.js';

const NEAR = 8;
const FAR = 31;
const FLOOR = -7;

/** Ropes that hang from glue. There is far too little ink to cross on platforms alone. */
export const swingSet = {
  id: 'swing-set',
  name: 'Swing Set',
  hint: 'A rope also holds on to a dab of glue, high up in the air.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 21, glue: 30 },
  par: 17,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: FAR + 18, y: -14 },
        { x: FAR + 18, y: 20 },
        { x: FAR + 10, y: 20 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 3, y: 7, scale: 1.2 },
    { x: 12, y: 9.4, scale: 1 },
    { x: 20, y: 10.4, scale: 1.4 },
    { x: 28.5, y: 9, scale: 1.1 },
    { x: 37, y: 7.4, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
