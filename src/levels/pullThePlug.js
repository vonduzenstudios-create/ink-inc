import { CLOUD, GRASS } from '../art/palette.js';

const POND = { left: 9, right: 22, bottom: -2.5, water: -0.5 };
const WELL = { left: 23, right: 26.2, bottom: -13 };

/**
 * A pond is in the way, and right behind it is a deep, dry well. Without the wall between them, the
 * water runs off, and the bottom of the pond can be walked on. A raft works as well.
 */
export const pullThePlug = {
  id: 'pull-the-plug',
  name: 'Pull the Plug',
  hint: ['Too wide to jump, and too deep to wade. That dry well behind the pond looks thirsty.', 'Erase the wall between the pond and the well, right down to the bottom of the pond.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WELL.right + 6, y: 0 },
  ink: { black: 24, whiteout: 18 },
  par: 14,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: WELL.right + 11, bottom: WELL.bottom - 1, top: 9 },
  water: [{ x: POND.left, y: POND.water, w: POND.right - POND.left }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -19 },
        { x: WELL.right + 18, y: -19 },
        { x: WELL.right + 18, y: 15 },
        { x: WELL.right + 10, y: 15 },
        { x: WELL.right + 10, y: 0 },
        { x: WELL.right, y: 0 },
        { x: WELL.right, y: WELL.bottom },
        { x: WELL.left, y: WELL.bottom },
        { x: WELL.left, y: 0 },
        { x: POND.right, y: 0 },
        { x: POND.right, y: POND.bottom },
        { x: POND.left, y: POND.bottom + 0.4 },
        { x: POND.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 15 },
        { x: -8, y: 15 },
      ],
    },
  ],
  clouds: [
    { x: 3, y: 6, scale: 1.2 },
    { x: 14, y: 6.8, scale: 1.4 },
    { x: 29, y: 6.2, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
