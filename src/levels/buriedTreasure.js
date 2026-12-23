import { CLOUD, GRASS, STONE } from '../art/palette.js';

const HILL = { left: 8, step: 10.5, right: 20, top: 5 };
const HOLES = [{ x: 12.2, y: 3.1 }, { x: 16, y: 2.2 }]; // the bottoms, left ends
const WIDE = 1.1;
const DIP = { right: 24, bottom: -1.3 };

/** Digging as one of the tools: two apples lie in holes in a hill, and tunnels let them roll out to the basket. */
export const buriedTreasure = {
  id: 'buried-treasure',
  name: 'Buried Treasure',
  hint: ['Two apples, stuck in the hill. Correction fluid digs tunnels, and apples roll downhill.', 'Dig a sloping tunnel from the bottom of each hole to the right, out of the hill, so the apples roll down into the basket.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 30, y: 0 },
  ink: { black: 30, whiteout: 36 },
  par: 22,
  brushes: ['pen', 'marker'],
  time: 120,
  bounds: { left: -2, right: 35, bottom: -3, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: 42, y: -9 },
        { x: 42, y: 19 },
        { x: 34, y: 19 },
        { x: 34, y: 0 },
        { x: DIP.right, y: 0 },
        { x: DIP.right, y: DIP.bottom },
        { x: HILL.right, y: DIP.bottom },
        { x: HILL.right, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 19 },
        { x: -8, y: 19 },
      ],
    },
    {
      // Stuck to the page, or what is over a tunnel would fall into it.
      color: STONE,
      superglue: true,
      points: [
        { x: HILL.left, y: 0 },
        { x: HILL.right, y: 0 },
        { x: HILL.right, y: HILL.top },
        ...[...HOLES].reverse().flatMap(({ x, y }) => [
          { x: x + WIDE, y: HILL.top },
          { x: x + WIDE, y },
          { x, y },
          { x, y: HILL.top },
        ]),
        { x: HILL.step, y: HILL.top },
        { x: HILL.step, y: 2.5 },
        { x: HILL.left, y: 2.5 },
      ],
    },
  ],
  apples: HOLES.map(({ x, y }) => ({ x: x + WIDE / 2, y: y + 0.32, r: 0.32 })),
  basket: { x: (HILL.right + DIP.right) / 2, y: DIP.bottom, w: 3.8, h: 1.3 },
  clouds: [
    { x: 4, y: 8, scale: 1.2 },
    { x: 14.5, y: 9.5, scale: 1.3 },
    { x: 27, y: 7.5, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
