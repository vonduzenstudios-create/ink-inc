import { CLOUD, GRASS, STEEL } from '../art/palette.js';

const NEAR = 10;
const FAR = 23;
const FLOOR = -7;
const RULER = { left: NEAR - 3.5, right: FAR + 3.5, y: 4.4, h: 1.1 };

/** Magnets hang from steel. A magnet loop around the player rolls along under the ruler, over a gap that no bridge spans. */
export const underTheRuler = {
  id: 'under-the-ruler',
  name: 'Under the Ruler',
  hint: ['Too far for any bridge. But magnets hang from steel, and round things roll.', 'Stand under the steel ruler and draw a big magnet circle around yourself, from the floor up to the ruler. Then run inside it. If it gets stuck, back up and take a run-up.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 7, y: 0 },
  ink: { black: 9, magnet: 40 },
  par: 24,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: FAR + 12, bottom: FLOOR - 1, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: FAR + 19, y: -14 },
        { x: FAR + 19, y: 16 },
        { x: FAR + 11, y: 16 },
        { x: FAR + 11, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
    {
      color: STEEL,
      steel: true,
      superglue: true,
      points: [
        { x: RULER.left, y: RULER.y },
        { x: RULER.right, y: RULER.y },
        { x: RULER.right, y: RULER.y + RULER.h },
        { x: RULER.left, y: RULER.y + RULER.h },
      ],
    },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 3, y: 7, scale: 1.2 },
    { x: 12, y: 7.8, scale: 1.1 },
    { x: 22, y: 7, scale: 1.3 },
    { x: 33, y: 6.6, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
