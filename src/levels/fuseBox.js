import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const NEAR = 18;
const FAR = 28;
const FLOOR = -5;
const RAMP = { left: 12, right: 18.5, high: 6.8, low: 5.6, thick: 0.6 };
const WEDGE = { x: 16.6, w: 1, h: 1.1 };
const APPLE = 0.55;
const DIP = { left: 30, right: 34.2, bottom: -1.4 };
const BANK = 1.4; // behind the basket, high enough to stop an apple that rolls in fast
const STOP = { x: 34.2, y: 3.5, w: 0.7, h: 4 }; // stops one that flies, and leaves room to walk under
const SKY = 20;

const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const slope = (x) => RAMP.high + ((x - RAMP.left) / (RAMP.right - RAMP.left)) * (RAMP.low - RAMP.high);

/**
 * Slow Fuse and Marble Run in one. A wooden block keeps the apple on its ramp until a fuse burns it away, and by
 * then there has to be a slide to the basket.
 */
export const fuseBox = {
  id: 'fuse-box',
  name: 'Fuse Box',
  hint: ['Once the wooden block burns, the apple is off. Have you thought about where it will land?', 'First glue a long line from the end of the ramp down to the basket. Then draw a rope from the wooden block into the fire, as a fuse.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 40.5, y: BANK },
  ink: { black: 120, glue: 75, whiteout: 9 },
  par: 90,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 180,
  bounds: { left: -2, right: 46, bottom: FLOOR - 1, top: 13 },
  fires: [{ x: 9.5, y: 0, w: 1.8 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: 53, y: -13 },
        { x: 53, y: SKY },
        { x: 45, y: SKY },
        { x: 45, y: BANK },
        { x: DIP.right, y: BANK },
        { x: DIP.right, y: DIP.bottom },
        { x: DIP.left, y: DIP.bottom },
        { x: DIP.left, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: RAMP.left, y: RAMP.high - RAMP.thick },
        { x: RAMP.right, y: RAMP.low - RAMP.thick },
        { x: RAMP.right, y: RAMP.low },
        { x: RAMP.left, y: RAMP.high },
      ],
    },
    { color: STONE, superglue: true, points: box(STOP.x, STOP.y, STOP.w, STOP.h) },
  ],
  blocks: [{ x: WEDGE.x, y: slope(WEDGE.x) + WEDGE.h / 2 + 0.06, w: WEDGE.w, h: WEDGE.h, density: 60, color: WOOD, burns: true }],
  apples: [{ x: WEDGE.x - WEDGE.w / 2 - APPLE + 0.05, y: slope(WEDGE.x - WEDGE.w / 2 - APPLE) + APPLE * 1.01 + 0.02, r: APPLE }],
  basket: { x: 32.1, y: DIP.bottom, w: 3.6, h: 1.4 },
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 4, y: 8.6, scale: 1.2 },
    { x: 24, y: 9.6, scale: 1.3 },
    { x: 41, y: 8.4, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
