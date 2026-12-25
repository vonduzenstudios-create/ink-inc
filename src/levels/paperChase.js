import { branch, GLASS, room } from './indoors.js';

const RIGHT = 22;
const TOP = 41;

/** [left, right, height] of the branches, from the bottom to the top. */
const BRANCHES = [
  [12, 18, 2.4], [5.5, 10.5, 4.8], [0, 4, 7.2], [6, 10, 9.6], [12.5, 16, 12], [18, 22, 14.4],
  [12, 15.5, 16.8], [0, 4.6, 17.2], [5.8, 9.4, 19.8], [11.4, 14.6, 22.4], [16.8, 22, 24.8], [11, 14.4, 27.4], [5.4, 8.8, 30], [0, 3.4, 32.6], [5.6, 9.4, 35.2], [11.6, 15.4, 37.8],
];

/** Somebody knocked over a candle, and the wrapping paper is on fire. Up the tree, quickly. */
export const paperChase = {
  id: 'paper-chase',
  name: 'Paper Chase',
  hint: ['A candle fell over, and all the wrapping paper is burning! Up the tree, from branch to branch.', 'Keep going up, and never stop for long. Jump and grab the end of a branch if it is too high. Swing over where the tree has a gap.'],
  spawn: { x: 3, y: 0.85 },
  exit: { x: 18.4, y: TOP },
  ink: { black: 24 },
  par: 8,
  brushes: ['pen'],
  time: 85,
  bounds: { left: -1.5, right: RIGHT + 1.5, bottom: -2, top: TOP + 7 },
  holiday: { indoors: true },
  paper: { x: -8, y: -4, w: RIGHT + 16, h: TOP + 16, speed: 0.55, wait: 4, chases: 2.5 },
  solids: [room([[0, 0], [RIGHT, 0]], TOP + 14, -6), ...BRANCHES.map(([left, right, y]) => branch(left, right, y)), branch(14, RIGHT, TOP)],
  swings: [{ x: 8.3, y: 24, length: 7.2, seat: 2 }],
  balls: BRANCHES.slice(2).filter((_, i) => i % 2).map(([left, right, y], i) => ({ x: (left + right) / 2, y: y + 0.36, r: 0.35, kind: 'gumball', color: GLASS[i % GLASS.length] })),
  trees: [{ x: 11, y: 0, h: 46, tiers: 11 }],
};
