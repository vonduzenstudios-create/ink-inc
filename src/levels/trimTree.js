import { APPLE } from '../art/palette.js';
import { baubles, branch, GINGER, PINE, room, slope, stuck, SUGAR } from './indoors.js';

const BOX = { x: 17, y: -2.4, w: 4 };
const ONE = 6;
const one = (x) => ONE + (9 - x) * 0.06;
const TWO = { left: 16.6, right: 30, high: 11.8, low: 10.4 }; // it slopes, so that ornaments roll off on the right
const two = (x) => TWO.high + ((x - TWO.left) / (TWO.right - TWO.left)) * (TWO.low - TWO.high);
const THREE = 19;
const TOP = 26;
const SKY = 40;
const peg = (x, y) => stuck(x, y, x + 0.5, y + 0.5, APPLE);

/**
 * The whole tree. An ornament is left on each of three branches, and all of them go into the box at its foot. Every
 * branch takes another way up, and the door is near the star.
 */
export const trimTheTree = {
  id: 'trim-the-tree',
  name: 'Trim the Tree',
  hint: [
    'Three ornaments are still up in the tree, and they belong in the box at its foot. The door is all the way up, near the star.',
    'Build steps to the first branch. Bounce on a tight line between the red pegs to the second, and erase the gingerbread. Then fly to the third branch and to the top. Push every ornament off its branch.',
  ],
  spawn: { x: 12, y: 1.5 },
  exit: { x: 8, y: TOP },
  ink: { black: 250, glue: 30, helium: 54, whiteout: 12 },
  par: 130,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 260,
  bounds: { left: -2, right: 36, bottom: -3.4, top: TOP + 9 },
  holiday: { indoors: true },
  bookmarks: [{ x: 7, y: ONE }, { x: 19.6, y: two(19.6) }, { x: 9.4, y: THREE }],
  solids: [
    room([[-1, 2.6], [3, 2], [BOX.x - 2.2, 0], [BOX.x - 2.2, BOX.y], [BOX.x + 2.2, BOX.y], [BOX.x + 2.2, 0], [31, 2], [35, 2.6]], SKY, -10),
    // It leans to the right, so that an ornament that lands on it rolls on. The first one lies in a dent.
    { color: PINE, superglue: true, points: [[0, ONE - 0.6], [9, ONE - 0.6], [9, ONE], [5, one(5)], [4.6, one(4.6) - 0.08], [4.2, one(4.2)], [2.4, one(2.4)], [0, ONE + 1.4]].map(([x, y]) => ({ x, y })) },
    peg(10.6, ONE + 1), peg(15.2, ONE + 1),
    { ...slope(TWO.left, TWO.high, TWO.right, TWO.low), permanent: true },
    // A gingerbread box around the second ornament.
    stuck(21.6, two(21.6), 22, two(21.6) + 2, GINGER), stuck(24.2, two(24.2), 24.6, two(21.6) + 2, GINGER), stuck(21.6, two(21.6) + 2, 24.6, two(21.6) + 2.4, GINGER),
    branch(5, 17.2, THREE), slope(5, THREE + 1.2, 7, THREE),
    branch(4.6, 12.2, TOP),
  ],
  blocks: [{ x: 5.4, y: TOP + 1.6, w: 0.6, h: 3.2, density: 20, color: SUGAR, candy: true }],
  apples: baubles([[4.6, one(4.6) - 0.06], [23.6, two(23.6) + 0.02], [14, THREE]], 0.55),
  basket: { x: BOX.x, y: BOX.y, w: BOX.w, h: 2.3 },
  trees: [{ x: 17, y: 0, h: 33 }],
};
