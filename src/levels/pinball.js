import { CLOUD, GRASS, STONE } from '../art/palette.js';

const BOX = { left: 9, right: 21, thick: 0.5 };
const GAP = 1.8;
const LEVELS = { top: 9.6, middle: 7, low: 4.4 };
const HOLE = { left: 13.6, right: 15.4 };
const SUMP = { left: 13, right: 16, bottom: -2.2 };
const DIP = { left: 18, right: 22.4, bottom: -1.3 };
const SKY = 20;

const box = (left, bottom, right, top) => [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }];
const shelf = (left, right, y) => ({ color: STONE, superglue: true, points: box(left, y - BOX.thick, right, y) });

/**
 * Two apples in a maze of shelves. Tipping the page to and fro rolls them down it, and a line held by glue closes
 * the hole in the last shelf, which would drop them in the wrong place.
 */
export const pinball = {
  id: 'pinball',
  name: 'Pinball',
  hint: ['Tip the page to and fro to roll the apples down to the basket. Watch out for the hole.', 'Dab glue on the edge of the hole in the lowest shelf, and draw a line across it. Then hold E, Q and E again.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 29, y: 0 },
  ink: { black: 24, glue: 9 },
  par: 11,
  brushes: ['pen'],
  time: 100,
  tilt: true,
  bounds: { left: -2, right: 34, bottom: -3.5, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -10 },
        { x: 41, y: -10 },
        { x: 41, y: SKY },
        { x: 33, y: SKY },
        { x: 33, y: 0 },
        { x: DIP.right, y: 0 },
        { x: DIP.right, y: DIP.bottom },
        { x: DIP.left, y: DIP.bottom },
        { x: DIP.left, y: 0 },
        { x: SUMP.right, y: 0 },
        { x: SUMP.right, y: SUMP.bottom },
        { x: SUMP.left, y: SUMP.bottom },
        { x: SUMP.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    { color: STONE, superglue: true, points: box(BOX.left - BOX.thick, LEVELS.low - BOX.thick, BOX.left, LEVELS.top + 1.6) },
    { color: STONE, superglue: true, points: box(BOX.right, 2.6, BOX.right + BOX.thick, LEVELS.top + 1.6) },
    shelf(BOX.left, BOX.right - GAP, LEVELS.top),
    shelf(BOX.left + GAP, BOX.right, LEVELS.middle),
    shelf(BOX.left, HOLE.left, LEVELS.low),
    shelf(HOLE.right, BOX.right - GAP, LEVELS.low),
  ],
  apples: [{ x: 11, y: LEVELS.top + 0.5, r: 0.5 }, { x: 13, y: LEVELS.top + 0.5, r: 0.5 }],
  basket: { x: 20.2, y: DIP.bottom, w: 4.2, h: 1.3 },
  clouds: [
    { x: 4, y: 8, scale: 1.2 },
    { x: 27, y: 8.6, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
