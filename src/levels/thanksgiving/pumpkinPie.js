import { APPLE, STONE, WOOD } from '../../art/palette.js';
import { glued, thornsOn } from '../shapes.js';
import { cloth, GOURD, indoors, PUMPKIN } from './look.js';

const HILL = { edge: 8.5, y: 7 };
const BOWL = { x: 23, w: 5.6, half: 3.2, floor: -2.2 };
const GAP = { left: 32, right: 36, floor: -4.5 };
const shape = (color, ...points) => ({ color, superglue: true, points: points.map(([x, y]) => ({ x, y })) });
const board = (...points) => ({ ...shape(WOOD, ...points), permanent: true });

/** Three things that go into a pie, each stuck in another part of the kitchen, and one bowl. */
export const pumpkinPie = {
  id: 'pumpkin-pie',
  name: 'Pumpkin Pie',
  hint: ['A pie needs a pumpkin, an apple and a gourd, all in the big bowl in the floor. Each of them has its own trouble.', 'The pumpkin needs a slope over to the shelf. A purple post holds the gourd. The apple needs a bridge, and a push to the left.'],
  spawn: { x: 1, y: HILL.y + 0.95 },
  exit: { x: 45, y: 0.6 },
  ink: { black: 90, whiteout: 9 },
  par: 34,
  brushes: ['pen', 'marker'],
  time: 100,
  bounds: { left: -2, right: 50, bottom: GAP.floor - 1, top: 16 },
  solids: [
    cloth([
      [-1, HILL.y + 0.1], [HILL.edge - 2, HILL.y + 0.1], [HILL.edge, HILL.y], [HILL.edge, 0],
      [BOWL.x - BOWL.half, 0], [BOWL.x - BOWL.half, BOWL.floor], [BOWL.x + BOWL.half, BOWL.floor], [BOWL.x + BOWL.half, 0],
      [GAP.left, 0.25], [GAP.left, GAP.floor], [GAP.right, GAP.floor], [GAP.right, 0.45], [42, 0.6], [49, 0.6],
    ], 25),
    board( [13.5, 4.3], [19.6, 3.5], [19.6, 3.9], [13.5, 4.8]),
    shape(STONE, [26.6, 1.9], [27.1, 1.9], [27.1, 5], [26.6, 5]),
    board( [25.2, 6.1], [33, 7.9], [33, 9.4], [32.6, 9.4], [32.6, 8.3], [25.2, 6.6]),
    shape(STONE, [29.2, 7.52], [29.7, 7.63], [29.7, 8.6], [29.2, 8.6]),
  ],
  apples: [
    { x: 4.6, y: HILL.y + 0.96, r: 0.85, bauble: true, color: PUMPKIN, costume: 'pumpkin' },
    { x: 30.3, y: 8.41, r: 0.6, bauble: true, color: GOURD, costume: 'fruit' },
    { x: 40, y: 1.22, r: 0.65, color: APPLE },
  ],
  basket: { x: BOWL.x, y: BOWL.floor, w: BOWL.w, h: 2.18 },
  bookmarks: [{ x: 28.4, y: 0.12 }],
  thorns: [thornsOn(GAP.left, GAP.right, GAP.floor)],
  ...indoors(),
};
