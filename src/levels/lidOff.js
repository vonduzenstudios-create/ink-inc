import { CLOUD, GRASS, WOOD } from '../art/palette.js';

const HOLE = { left: 11, right: 13.6 };
const LID = { w: 5, h: 0.8 };
const MIDDLE = (HOLE.left + HOLE.right) / 2;
const CAVE = { y: -6, roof: -3.2, right: 25 };
const SKY = 26;

/** The exit is in a cave, under a lid that weighs far more than the player. A big balloon lifts it off. */
export const lidOff = {
  id: 'lid-off',
  name: 'Lid Off',
  hint: ['The way out is down there, under a heavy wooden lid. You can’t push it, but something could lift it.', 'Draw a big circle, and a rope from the lid to it. Then fill it with plenty of helium.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: CAVE.right - 4, y: CAVE.y },
  ink: { black: 54, helium: 48 },
  par: 36,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: CAVE.right + 1, bottom: CAVE.y - 1, top: 18 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 }, { x: CAVE.right + 7, y: -13 }, { x: CAVE.right + 7, y: SKY }, { x: CAVE.right, y: SKY }, { x: CAVE.right, y: 0 },
        { x: MIDDLE + LID.w / 2 + 0.1, y: 0 }, { x: MIDDLE + LID.w / 2 + 0.1, y: -LID.h }, { x: HOLE.right, y: -LID.h },
        { x: HOLE.right, y: CAVE.roof }, { x: CAVE.right, y: CAVE.roof }, { x: CAVE.right, y: CAVE.y }, { x: HOLE.left, y: CAVE.y },
        { x: HOLE.left, y: -LID.h }, { x: MIDDLE - LID.w / 2 - 0.1, y: -LID.h }, { x: MIDDLE - LID.w / 2 - 0.1, y: 0 },
        { x: -1, y: 0 }, { x: -1, y: SKY }, { x: -8, y: SKY },
      ],
    },
  ],
  blocks: [{ x: MIDDLE, y: -LID.h / 2, w: LID.w, h: LID.h, density: 36, color: WOOD }],
  clouds: [{ x: 4, y: 8, scale: 1.2 }, { x: 13, y: 12.5, scale: 1.3 }, { x: 21, y: 7.5, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
