import { CLOUD, GRASS, STONE } from '../art/palette.js';

const HOLE = { left: 8.6, right: 11, bottom: -4.5 };
const VALLEY = { left: 15, right: 21.5, bottom: -4 };
const DESK = { left: 24, right: 28, top: 2.6 };

/**
 * The door stays locked until the apple is in the basket. The apple lies in a hole that is too narrow
 * to push it out of, and there is a valley and a high desk after that. A tight line of the fine
 * tip pulls hard on something this light, enough to fling it out of the hole.
 */
export const teachersApple = {
  id: 'teachers-apple',
  name: "Teacher's Apple",
  hint: 'The door opens once the apple is in the basket. It must have rolled into that hole somehow.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 32.5, y: 0 },
  ink: { black: 56 },
  brushes: ['fineTip', 'pen'],
  time: 180,
  bounds: { left: -2, right: 38, bottom: -6, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: 44, y: -12 },
        { x: 44, y: 20 },
        { x: 37, y: 20 },
        { x: 37, y: 0 },
        { x: VALLEY.right, y: 0 },
        { x: VALLEY.right, y: VALLEY.bottom },
        { x: VALLEY.left, y: VALLEY.bottom },
        { x: VALLEY.left, y: 0 },
        { x: HOLE.right, y: 0 },
        { x: HOLE.right, y: HOLE.bottom },
        { x: HOLE.left, y: HOLE.bottom },
        { x: HOLE.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: DESK.left, y: 0 },
        { x: DESK.right, y: 0 },
        { x: DESK.right, y: DESK.top },
        { x: DESK.left, y: DESK.top },
      ],
    },
  ],
  thorns: [{ points: [{ x: VALLEY.left + 0.1, y: VALLEY.bottom }, { x: VALLEY.right - 0.1, y: VALLEY.bottom }], height: 1 }],
  apples: [{ x: 9.8, y: HOLE.bottom + 0.6, r: 0.6 }],
  basket: { x: 26, y: DESK.top, w: 1.8, h: 1.1 },
  clouds: [
    { x: 4.5, y: 7.2, scale: 1.2 },
    { x: 14, y: 9, scale: 1.4 },
    { x: 32, y: 7.6, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
