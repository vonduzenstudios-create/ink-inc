import { yard } from '../shapes.js';
import { bed } from '../land.js';
import { BRICK, SLATE, eve, wall, windows } from './houses.js';

const ROOF = 5;
const ALLEY = { left: 13, right: 31, floor: -4 };
const FAR = { roof: 4, right: 46 };

/** The reindeer have the night off, so the sleigh needs balloons, and the wind does the pulling. */
export const balloonSleigh = {
  id: 'reindeer-day-off',
  name: 'Reindeer Day Off',
  hint: ['No reindeer tonight, but there is wind, and there is helium.', 'Draw two circles over the sleigh, tie one to its front and one to its back with the fine tip, get in, and fill both with helium.'],
  spawn: { x: 1.5, y: ROOF + 0.85 },
  exit: { x: 42, y: FAR.roof },
  ink: { black: 80, helium: 45 },
  par: 50,
  brushes: ['fineTip', 'pen'],
  time: 100,
  holiday: eve([24, 18, 2], [], 0.7),
  bounds: { left: -2, right: FAR.right + 1, bottom: ALLEY.floor - 1, top: 22 },
  winds: [{ x: 1, y: ROOF + 8, w: FAR.right - 1, h: 9, vx: 5, gust: 0.1, shelter: 0 }],
  solids: [
    { ...yard([[-1, ROOF - 1], [ALLEY.left - 0.7, ROOF - 1], [ALLEY.left - 0.7, ALLEY.floor], [ALLEY.right + 0.7, ALLEY.floor], [ALLEY.right + 0.7, FAR.roof - 1], [FAR.right, FAR.roof - 1]], 30), color: BRICK },
    wall(-1, ROOF - 1, ALLEY.left, ROOF, SLATE),
    wall(ALLEY.right, FAR.roof - 1, FAR.right, FAR.roof, SLATE),
  ],
  blocks: [{ x: 7.5, y: ROOF + 0.82, w: 4, h: 1.6, sleigh: true, density: 11 }],
  thorns: [bed(ALLEY.left - 0.7, ALLEY.right + 0.7, ALLEY.floor)],
  windows: windows([2, 5, 8, 11], [2, -1.2]).concat(windows([33.4, 36.4, 39.4, 42.4], [1.5, -1.5])),
};
