import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { haunted, pumpkin, wall } from './parts.js';

const PITS = [[34, 40.4, 0], [63, 69.2, 4.4], [97, 103.6, 0]];
const LOW = { left: 80, right: 85, y: 0 };
const END = 124;
const HIGH = 2.3; // the monster's middle over the ground

const profile = [
  [-1, 0], [34, 0], [34, -5], [40.4, -5], [40.4, 0], [46, 0], [51, 1.8], [54, 1.8], [54, 4.4], [63, 4.4], [63, -1], [69.2, -1], [69.2, 4.4], [72, 4.4],
  [77, 0], [97, 0], [97, -5], [103.6, -5], [103.6, 0], [110, 0], [110, 2.4], [END + 6, 2.4],
];

/** Something big and hungry is right behind the player, and it eats bridges. */
export const runForIt = {
  id: 'run-for-it',
  name: 'Run!',
  hint: ['Let sleeping monsters lie. If only the door weren’t on the other side.', 'It wakes up when you leave, and it is nearly as fast as you. Draw a bridge as you come to each gap. The marker makes the strongest ones. Then don’t stop to admire it.'],
  spawn: { x: 11, y: 0.85 },
  exit: { x: END, y: 2.4 },
  ink: { black: 120 },
  par: 38,
  brushes: ['pen', 'marker'],
  time: 45,
  theme: haunted({
    moon: { x: 20, y: 11, r: 2.4 },
    trees: [{ x: 7.4, y: 0, h: 6.6 }, { x: 25, y: 0, h: 5.6, way: -1 }, { x: 43.6, y: 0, h: 6.2 }, { x: 58.6, y: 4.4, h: 5.6 }, { x: 78.6, y: 0, h: 5.4, way: -1 }, { x: 93, y: 0, h: 6.6 }, { x: 107, y: 0, h: 6 }, { x: 119, y: 2.4, h: 6, way: -1 }],
    fences: [{ x: 14, y: 0, w: 8 }, { x: 87, y: 0, w: 5 }, { x: 113, y: 2.4, w: 5 }],
    graves: [{ x: 28, y: 0 }, { x: 30.4, y: 0, h: 1.5 }, { x: 56.4, y: 4.4 }, { x: 61, y: 4.4, h: 1.5 }, { x: 105.6, y: 0 }],
    mist: 1.4, bats: 9,
  }),
  bounds: { left: -2, right: END + 7, bottom: -6, top: 15 },
  solids: [yard(profile, 26), wall(LOW.left, LOW.y + 1.15, LOW.right, LOW.y + 5.2)],
  balls: [105, 106.2, 107.5].map((x, i) => pumpkin(x, 0, 0.4 + 0.06 * i, { smash: 4 })),
  spooks: [{
    kind: 'monster', x: 3.4, y: HIGH, from: 15, speed: 5.4,
    path: [[34, HIGH], [40, HIGH + 0.4], [46, HIGH], [53, 5], [57, 4.4 + HIGH], [70, 4.4 + HIGH], [77, HIGH], [104, HIGH], [110, 4.4], [END - 7, 2.4 + HIGH]],
  }],
  bookmarks: [{ x: 56, y: 4.4 }, { x: 88, y: 0 }],
  thorns: PITS.map(([left, right], i) => bed(left, right, i === 1 ? -1 : -5)),
};
