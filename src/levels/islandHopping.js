import { clouds, glued, yard } from './shapes.js';

const DIP = { left: 15, right: 21, floor: -1.6 };
const THICK = 0.8;
const ISLANDS = {
  low: { left: 7.5, right: 14, y: 5 },
  middle: { left: 20, right: 26.5, y: 10 },
  far: { left: 32.5, right: 37.5, y: 10 },
  high: { left: 6, right: 15.5, y: 15 },
};
// Pairs of blocks to tie lines to, by the middle of their tops.
const PAIRS = [[2, 6, 3], [15.6, 18.8, 7], [27.8, 31.2, 10], [16.8, 19.2, 12]];
const PEG = 0.4;
const SKY = 34;

const island = ({ left, right, y }) => glued(left, y - THICK, right, y);
const peg = (x, y) => glued(x - PEG / 2, y - PEG, x + PEG / 2, y);

/**
 * Four islands in the sky with an apple each, and only the fine tip to get from one to the next: tight lines are
 * trampolines. Whatever falls off an island rolls to the basket, because the ground slopes down to it from both sides.
 */
export const islandHopping = {
  id: 'island-hopping',
  name: 'Island Hopping',
  hint: ['Every island has an apple, and all you have is a fine tip and some glue. What goes up can come down again.', 'Tie a straight line between two small purple blocks. It is a trampoline: land on it and keep jump held. Then push the apples over the edge.'],
  spawn: { x: 0.8, y: 2.1 },
  exit: { x: 8, y: ISLANDS.high.y },
  ink: { black: 45, glue: 24 },
  par: 16,
  brushes: ['fineTip'],
  time: 240,
  bounds: { left: -2, right: 42, bottom: -3, top: 26 },
  solids: [
    yard([[-1, 1.2], [DIP.left, 0], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0], [41, 2]], SKY),
    ...Object.values(ISLANDS).map(island),
    ...PAIRS.flatMap(([a, b, y]) => [peg(a, y), peg(b, y)]),
  ],
  apples: [
    { x: 11.5, y: ISLANDS.low.y + 0.5, r: 0.5 },
    { x: 23.2, y: ISLANDS.middle.y + 0.5, r: 0.5 },
    { x: 34.6, y: ISLANDS.far.y + 0.5, r: 0.5 },
    { x: 11.5, y: ISLANDS.high.y + 0.5, r: 0.5 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 5.8, h: 1.6 },
  bookmarks: [{ x: 9.5, y: ISLANDS.low.y }, { x: 24.8, y: ISLANDS.middle.y }, { x: 13.6, y: ISLANDS.high.y }],
  clouds: clouds([[4, 11, 1.1], [30, 16, 1.4], [18, 20.5, 1.2], [36, 5.5, 1]]),
};
