import { CLOUD, GRASS, WOOD } from '../art/palette.js';
import { bed, land } from './land.js';

const DOCK = { left: 9, right: 23, y: -3.4, water: -2.2 };
const RAFT = { x: 12.2, w: 5.4, h: 1 };

/** The wind would blow the raft across the pond, but it lies between thorns that stick out of the water. More water covers them. */
export const lowTide = {
  id: 'low-tide',
  name: 'Low Tide',
  hint: ['There is a raft and there is a wind, but the raft is stuck between the thorns. The water is too low.', 'Pour in water until the raft floats above the thorns. Then glue a tall line to it for a sail, and hop on.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: DOCK.right + 6, y: 0 },
  ink: { black: 27, glue: 9, watercolor: 72 },
  par: 32,
  brushes: ['pen', 'marker'],
  time: 120,
  bounds: { left: -2, right: DOCK.right + 11, bottom: DOCK.y - 1.4, top: 10 },
  winds: [{ x: 7, y: DOCK.y, w: DOCK.right - 6, h: 11, vx: 20, gust: 0.2, shelter: 0.9 }],
  solids: [
    { color: GRASS, points: land([[-1, 0], [DOCK.left, 0], [DOCK.left, DOCK.y], [DOCK.right, DOCK.y], [DOCK.right, 0], [DOCK.right + 10, 0]], { sky: 17, bottom: -10 }) },
  ],
  blocks: [{ x: RAFT.x, y: DOCK.water + 0.1, w: RAFT.w, h: RAFT.h, density: 10, color: WOOD }],
  water: [{ x: DOCK.left, y: DOCK.water, w: DOCK.right - DOCK.left }],
  thorns: [bed(DOCK.left, DOCK.right, DOCK.y, 2)],
  clouds: [{ x: 3, y: 6.8, scale: 1.2 }, { x: 14, y: 7.8, scale: 1.4 }, { x: 26, y: 6.8, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
