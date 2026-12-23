import { CLOUD, GRASS } from '../art/palette.js';

const HIGH = 5;
const NEAR = 9;
const ISLAND = { left: 18, right: 24, top: 0 };
const FAR = 27.4;
const FLOOR = -6;

/**
 * Glue as one of the tools: an apple has to get from the high ground to a basket far below, over a gap.
 * Lines that stick to glue make a slide for it, and the player needs a way over as well.
 */
export const marbleRun = {
  id: 'marble-run',
  name: 'Marble Run',
  hint: ['The apple belongs in the basket. It rolls, so give it something to roll on.', 'Glue a long line in the air that slopes from the apple’s ledge to just above the basket. Then push the apple onto it.'],
  spawn: { x: 1.5, y: HIGH + 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 60, glue: 60 },
  par: 40,
  brushes: ['pen', 'marker'],
  time: 150,
  bounds: { left: -2, right: FAR + 11, bottom: FLOOR - 1, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: FAR + 18, y: -13 },
        { x: FAR + 18, y: 20 },
        { x: FAR + 10, y: 20 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: ISLAND.right, y: FLOOR },
        { x: ISLAND.right, y: ISLAND.top },
        { x: ISLAND.left, y: ISLAND.top },
        { x: ISLAND.left, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: HIGH },
        { x: -1, y: HIGH },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
  ],
  apples: [{ x: 6, y: HIGH + 0.5, r: 0.5 }],
  basket: { x: 20.4, y: ISLAND.top, w: 3.6, h: 1.4 },
  thorns: [
    { points: [{ x: NEAR + 0.1, y: FLOOR }, { x: ISLAND.left - 0.1, y: FLOOR }], height: 1 },
    { points: [{ x: ISLAND.right + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 },
  ],
  clouds: [
    { x: 3, y: 11, scale: 1.2 },
    { x: 14, y: 9.5, scale: 1.3 },
    { x: 25, y: 8, scale: 1.1 },
    { x: 34, y: 9, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
