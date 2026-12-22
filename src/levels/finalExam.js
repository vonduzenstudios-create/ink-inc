import { CLOUD, GRASS, STONE } from '../art/palette.js';

const PIT = { left: 5.7, right: 9.1, bottom: -1.5 };
const SLOPE = 1.4; // it goes down from the hole to the basket
const DIP = { left: 19.5, right: 27.3, bottom: -2.1 }; // the basket stands in here, up to its rim
const WALL = { left: 32, right: 34.6, top: 4.8 };
const NOTCH = { left: 32.5, right: 34.1, bottom: 3.8 };
const POST = { x: 22.8, y: 4.2, w: 0.7, h: 6 };
const CELL = { x: 10.6, y: 8.4, size: 2.4, thick: 0.45 };

const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/**
 * Three apples, each in trouble of its own: one in a hole, one locked up in a box, and one sunk into
 * the top of a wall that the player has to get over too. Ropes with a weight lift the first over the
 * box and the last over the post, and white-out cuts them. From the hole on, the ground slopes down to
 * the basket. Every tool so far is there.
 */
export const finalExam = {
  id: 'final-exam',
  name: 'Final Exam',
  hint: ['Three apples, and nothing you have not done before. Show your work.', 'A weight on a rope lifts an apple over the purple post or box. White-out cuts ropes, and opens the box.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 39, y: 0 },
  ink: { black: 210, glue: 24, helium: 24, watercolor: 15, whiteout: 12 },
  par: 95,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 44, bottom: -5, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: 50, y: -12 },
        { x: 50, y: 21 },
        { x: 43, y: 21 },
        { x: 43, y: 0 },
        { x: WALL.right, y: 0 },
        { x: WALL.right, y: WALL.top },
        { x: NOTCH.right, y: WALL.top },
        { x: NOTCH.right, y: NOTCH.bottom },
        { x: NOTCH.left, y: NOTCH.bottom },
        { x: NOTCH.left, y: WALL.top },
        { x: WALL.left, y: WALL.top },
        { x: WALL.left, y: 0 },
        { x: DIP.right, y: 0 },
        { x: DIP.right, y: DIP.bottom },
        { x: DIP.left, y: DIP.bottom },
        { x: DIP.left, y: 0 },
        { x: PIT.right + 0.8, y: SLOPE },
        { x: PIT.right, y: SLOPE - 0.7 },
        { x: PIT.right, y: PIT.bottom },
        { x: PIT.left, y: PIT.bottom },
        { x: PIT.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 21 },
        { x: -8, y: 21 },
      ],
    },
    { color: STONE, superglue: true, points: box(POST.x, POST.y, POST.w, POST.h) },
    ...[
      box(CELL.x, CELL.y, CELL.size, CELL.thick),
      box(CELL.x, CELL.y + CELL.size - CELL.thick, CELL.size, CELL.thick),
      box(CELL.x, CELL.y + CELL.thick, CELL.thick, CELL.size - 2 * CELL.thick),
      box(CELL.x + CELL.size - CELL.thick, CELL.y + CELL.thick, CELL.thick, CELL.size - 2 * CELL.thick),
    ].map((points) => ({ color: STONE, superglue: true, points })),
  ],
  apples: [
    { x: 6.6, y: PIT.bottom + 0.6, r: 0.6 },
    { x: CELL.x + CELL.size / 2, y: CELL.y + CELL.thick + 0.61, r: 0.6 },
    { x: 33.3, y: NOTCH.bottom + 0.6, r: 0.6 },
  ],
  basket: { x: 23.4, y: DIP.bottom, w: 7, h: 2 },
  clouds: [
    { x: 4, y: 9, scale: 1.2, color: CLOUD },
    { x: 17.4, y: 10, scale: 1.2, color: CLOUD },
  ],
};
