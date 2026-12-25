import { baubles, GINGER, GLASS, PINE, room, stuck } from './indoors.js';
import { box } from './land.js';

const R = 1.1;
const WALL = { x: 29, columns: 3, rows: 7 };
const LEDGE = { x: 43, y: 2.6 }; // stops the ornament and what is left of the wall
const TOPS = [13, 9.3, 5.6];

const cookie = (x, y, w, h, density = 9) => ({ x, y: y + h / 2 + 0.01, w, h, density, color: GINGER, ginger: true });
/** Three cookies in a pile: two that stand and one on top. */
const pile = (x, y) => [cookie(x - 0.5, y, 0.5, 0.9), cookie(x + 0.5, y, 0.5, 0.9), cookie(x, y + 0.91, 1.8, 0.4)];
const lip = (x, y, h) => ({ color: PINE, superglue: true, points: box(x, y, 0.6, h) });
const shelf = (left, right, y) => stuck(left, y - 0.6, right, y, PINE);

/** A giant glass ornament rolls down the branches while the page is tipped to and fro, through everything in its way. */
export const baubleRun = {
  id: 'bauble-run',
  name: 'Bauble Run',
  hint: ['That gingerbread wall won’t move for you. The ornament at the top of the tree is a lot heavier than you.', 'Tip the page with E, then Q, then E again. The ornament rolls from branch to branch, and then right through the wall. Stay on the left.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 47, y: LEDGE.y },
  ink: { black: 2 },
  par: 1,
  brushes: ['pen'],
  tilt: true,
  time: 60,
  bounds: { left: -2, right: 52, bottom: -2, top: 18 },
  holiday: { indoors: true },
  solids: [
    room([[-1, 0], [LEDGE.x, 0], [LEDGE.x, LEDGE.y], [51, LEDGE.y]], 26, -10),
    shelf(10.5, 16, TOPS[0]), lip(9.9, TOPS[0] - 0.6, 2),
    shelf(8.6, 20.4, TOPS[1]), lip(20.4, TOPS[1] - 0.6, 3.4),
    shelf(5, 22.6, TOPS[2]), lip(4.4, TOPS[2] - 0.6, 7.2),
    stuck(WALL.x - 0.4, WALL.rows * 0.8 + 0.4, WALL.x + 4.2, 26),
  ],
  blocks: [
    ...pile(17.6, TOPS[1]), ...pile(13, TOPS[1]),
    ...pile(12.4, TOPS[2]), ...pile(16, TOPS[2]), ...pile(19.6, TOPS[2]),
    ...Array.from({ length: WALL.rows * WALL.columns }, (_, i) => cookie(WALL.x + 0.6 + (i % WALL.columns) * 1.22, Math.floor(i / WALL.columns) * 0.8, 1.2, 0.79, 34)),
  ],
  boulders: [{ x: 12, y: TOPS[0] + R, r: R, color: GLASS[0], bauble: true }],
  balls: baubles([[11.2, TOPS[2]], [14.2, TOPS[2]], [17.8, TOPS[2]], [15.3, TOPS[1]], [11, TOPS[1]]], 0.35).map(({ x, y, r, color }) => ({ x, y, r, color, kind: 'gumball' })),
  trees: [{ x: 13.8, y: 0, h: 16.5 }],
};
