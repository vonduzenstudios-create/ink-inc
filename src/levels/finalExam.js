import { CLOUD, GRASS, STONE } from '../art/palette.js';

const PIT = { left: 6.5, right: 8.9, bottom: -4.5 };
const HILL = { from: 14, to: 16, top: 1.8 };
const DIP = { left: 19.5, right: 24.1, bottom: -1.6 }; // the basket stands in here, up to its rim
const WALL = { left: 30, right: 32.6, top: 6 };
const NOTCH = { left: 30.5, right: 32.1, bottom: 5 };
const CELL = { x: 10.6, y: 7.6, size: 2.4, thick: 0.45 };

const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/**
 * Three apples, each in trouble of its own: one in a hole, one locked up over a hill that rolls it
 * into the same hole, and one sunk into the top of a wall that the player has to get over too. Every tool so far is
 * there, with little of each.
 */
export const finalExam = {
  id: 'final-exam',
  name: 'Final Exam',
  hint: 'Three apples. Show your work.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 37, y: 0 },
  ink: { black: 36, glue: 8, helium: 8, watercolor: 5, whiteout: 3 },
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 42, bottom: -6, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: 48, y: -12 },
        { x: 48, y: 21 },
        { x: 41, y: 21 },
        { x: 41, y: 0 },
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
        { x: HILL.to + 0.8, y: HILL.top - 0.6 },
        { x: HILL.to, y: HILL.top },
        { x: HILL.from, y: HILL.top },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.bottom },
        { x: PIT.left, y: PIT.bottom },
        { x: PIT.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 21 },
        { x: -8, y: 21 },
      ],
    },
    ...[
      box(CELL.x, CELL.y, CELL.size, CELL.thick),
      box(CELL.x, CELL.y + CELL.size - CELL.thick, CELL.size, CELL.thick),
      box(CELL.x, CELL.y + CELL.thick, CELL.thick, CELL.size - 2 * CELL.thick),
      box(CELL.x + CELL.size - CELL.thick, CELL.y + CELL.thick, CELL.thick, CELL.size - 2 * CELL.thick),
    ].map((points) => ({ color: STONE, superglue: true, points })),
  ],
  apples: [
    { x: 7.7, y: PIT.bottom + 0.6, r: 0.6 },
    { x: CELL.x + CELL.size / 2, y: CELL.y + CELL.thick + 0.61, r: 0.6 },
    { x: 31.3, y: NOTCH.bottom + 0.6, r: 0.6 },
  ],
  basket: { x: 21.8, y: DIP.bottom, w: 3.8, h: 1.5 },
  clouds: [
    { x: 4, y: 9, scale: 1.2, color: CLOUD },
    { x: 22, y: 9.5, scale: 1.4, color: CLOUD },
  ],
};
