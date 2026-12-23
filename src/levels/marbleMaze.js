import { WOOD } from '../art/palette.js';
import { clouds, glued, yard } from './shapes.js';

const MAZE = { left: 10, right: 26, top: 15.8 };
const WALL = 0.5; // how thick its walls and shelves are
const GAP = 1.8;
const SHELVES = [14, 11.2, 8.4, 5.6];
const POST = 19;
const PLUG = MAZE.left + GAP / 2;
const HOLE = { left: 17, right: 18.8 };
const DIP = { left: 9, right: 13.4, floor: -1.3 };
const SUMP = { left: 16.4, right: 19.4, floor: -2.2 };
const SKY = 26;

const shelf = (left, right, y) => glued(left, y - WALL, right, y);

/**
 * Four shelves that apples roll down while the page is tipped to and fro. Something is wrong on each of them: a
 * purple post to erase, a wooden plug to burn, the fire that burned it, and a hole to close.
 */
export const marbleMaze = {
  id: 'marble-maze',
  name: 'Marble Maze',
  hint: ['Tip the page to and fro to roll the apples down to the basket. Clear the way for them first.', 'Erase the purple post, burn the wooden plug with a rope from the fire, put out the fire, and glue a line over the hole. Then hold E, Q, E and Q.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 33, y: 0 },
  ink: { black: 90, glue: 24, watercolor: 18, whiteout: 6 },
  par: 30,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 240,
  tilt: true,
  bounds: { left: -2, right: 38, bottom: -3.5, top: 18 },
  fires: [{ x: 14.6, y: SHELVES[2], w: 1.4 }],
  solids: [
    yard(
      [
        [-1, 0], [DIP.left, 0], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0],
        [SUMP.left, 0], [SUMP.left, SUMP.floor], [SUMP.right, SUMP.floor], [SUMP.right, 0], [37, 0],
      ],
      SKY,
    ),
    glued(MAZE.left - WALL, 3.6, MAZE.left, MAZE.top),
    glued(MAZE.right, SHELVES[3] - WALL, MAZE.right + WALL, MAZE.top),
    shelf(MAZE.left, MAZE.right - GAP, SHELVES[0]),
    shelf(MAZE.left + GAP, MAZE.right, SHELVES[1]),
    shelf(MAZE.left, MAZE.right - GAP, SHELVES[2]),
    shelf(MAZE.left + GAP, HOLE.left, SHELVES[3]),
    shelf(HOLE.right, MAZE.right, SHELVES[3]),
    glued(POST - 0.3, SHELVES[0], POST + 0.3, SHELVES[0] + 1.4),
    // The lips that the plug lies on.
    glued(MAZE.left, SHELVES[1] - WALL - 0.35, MAZE.left + 0.25, SHELVES[1] - WALL),
    glued(MAZE.left + GAP - 0.25, SHELVES[1] - WALL - 0.35, MAZE.left + GAP, SHELVES[1] - WALL),
  ],
  blocks: [{ x: PLUG, y: SHELVES[1] - WALL / 2 + 0.02, w: GAP - 0.1, h: WALL, density: 60, color: WOOD, burns: true }],
  apples: [{ x: 12, y: SHELVES[0] + 0.48, r: 0.45 }, { x: 14, y: SHELVES[0] + 0.48, r: 0.45 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 4.2, h: 1.3 },
  clouds: clouds([[4, 9, 1.2], [31, 10, 1.3], [5, 16, 1]]),
};
