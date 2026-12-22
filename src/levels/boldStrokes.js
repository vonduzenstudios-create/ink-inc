import { CLOUD, GRASS } from '../art/palette.js';

const NEAR = 8;
const FAR = 21; // too far apart for a pen line, or for two on top of each other
const FLOOR = -6;

/** Introduces the marker. The gap takes three pen lines on top of each other, or a single one with the marker. */
export const boldStrokes = {
  id: 'bold-strokes',
  name: 'Bold Strokes',
  hint: 'A gift from the art teacher: the marker. It draws one strong, stiff line where the pen needs several.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 132 },
  par: 44,
  brushes: ['pen', 'marker'],
  time: 45,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 10 },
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
    { x: 4, y: 6.4, scale: 1.2 },
    { x: 14.5, y: 7.6, scale: 1.5 },
    { x: 25, y: 6, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
