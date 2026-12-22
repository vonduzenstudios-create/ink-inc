import { CLOUD, GRASS, STONE } from '../art/palette.js';

const DITCH = { left: 8, right: 11.6, bottom: -0.8 };
const VALLEY = { left: 15.5, right: 20.2, bottom: -1.2 };
const DIP = { left: 23.6, right: 27, bottom: -1.2 }; // the basket stands in here, up to its rim
const BOARD = { x: 27, bottom: 3.3, top: 9.2 };

/**
 * The door stays locked until the apple is in the basket. The sides of the ditch are too steep to push
 * it out, and there is a valley after that. A tight line of the fine tip pulls what it is tied to
 * toward its other end. The board over the basket is where to pull it to: from there it drops in.
 */
export const teachersApple = {
  id: 'teachers-apple',
  name: "Teacher's Apple",
  hint: ['The door opens once the apple is in the basket. A straight, tight line of the fine tip pulls, so tie the apple to that board.', 'Draw one straight line from the apple to the stone board and let go. If the apple stops short, pull it again.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 33, y: 0 },
  ink: { black: 30 },
  brushes: ['fineTip', 'pen'],
  time: 180,
  bounds: { left: -2, right: 38, bottom: -4, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: 44, y: -12 },
        { x: 44, y: 20 },
        { x: 37, y: 20 },
        { x: 37, y: 0 },
        { x: DIP.right, y: 0 },
        { x: DIP.right, y: DIP.bottom },
        { x: DIP.left, y: DIP.bottom },
        { x: DIP.left, y: 0 },
        { x: VALLEY.right, y: 0 },
        { x: VALLEY.right, y: VALLEY.bottom },
        { x: VALLEY.left, y: VALLEY.bottom },
        { x: VALLEY.left, y: 0 },
        { x: DITCH.right, y: 0 },
        { x: DITCH.right, y: DITCH.bottom },
        { x: DITCH.left, y: DITCH.bottom },
        { x: DITCH.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: BOARD.x, y: BOARD.bottom },
        { x: BOARD.x + 0.8, y: BOARD.bottom },
        { x: BOARD.x + 0.8, y: BOARD.top + 0.8 },
        { x: BOARD.x - 1.6, y: BOARD.top + 0.8 },
        { x: BOARD.x - 1.6, y: BOARD.top },
        { x: BOARD.x, y: BOARD.top },
      ],
    },
  ],
  thorns: [{ points: [{ x: VALLEY.left + 0.1, y: VALLEY.bottom }, { x: VALLEY.right - 0.1, y: VALLEY.bottom }] }],
  apples: [{ x: 10, y: DITCH.bottom + 0.6, r: 0.6 }],
  basket: { x: 25.3, y: DIP.bottom, w: 2.6, h: 1.1 },
  clouds: [
    { x: 4.5, y: 7.2, scale: 1.2 },
    { x: 14, y: 9, scale: 1.4 },
    { x: 33, y: 7.6, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
