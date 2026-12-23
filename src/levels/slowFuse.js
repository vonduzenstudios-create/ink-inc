import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const NEAR = 17.5;
const SLOT = { left: 21, right: 24.8, floor: -3.1 };
const SHELF = -1.2; // the thorny ground on both sides of the slot
const FAR = 27.4;
const SKY = 18;
const ROCK = 1.55;
const RAMP = { left: 13.5, right: 20.6, high: 6.4, low: 5.4, thick: 0.6 };
const WEDGE = { x: 18.6, w: 0.8, h: 1.3 };
const slope = (x) => RAMP.high + ((x - RAMP.left) / (RAMP.right - RAMP.left)) * (RAMP.low - RAMP.high);

/**
 * A rock waits on a ramp behind a wooden block, high above the gap. Fire runs along a drawn line, so a line
 * from the fire to the block burns it away, and the rock drops into the slot as a stepping stone.
 */
export const slowFuse = {
  id: 'slow-fuse',
  name: 'Slow Fuse',
  hint: ['Only a block of wood holds that rock back. Drawings burn from one end to the other.', 'Tie a rope to the wooden block with the fine tip, and to the ground in the fire. It burns like a fuse. The rock will be your stepping stone.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 12, glue: 12 },
  par: 11,
  brushes: ['fineTip', 'pen'],
  time: 75,
  bounds: { left: -2, right: FAR + 11, bottom: SLOT.floor - 1.5, top: 13 },
  fires: [{ x: 12.5, y: 0, w: 1.8 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -11 },
        { x: FAR + 18, y: -11 },
        { x: FAR + 18, y: SKY },
        { x: FAR + 10, y: SKY },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: SHELF },
        { x: SLOT.right, y: SHELF },
        { x: SLOT.right, y: SLOT.floor },
        { x: SLOT.left, y: SLOT.floor },
        { x: SLOT.left, y: SHELF },
        { x: NEAR, y: SHELF },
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
    {
      // Stops the rock over the slot.
      color: STONE,
      superglue: true,
      points: [{ x: SLOT.right, y: 4.8 }, { x: SLOT.right + 0.7, y: 4.8 }, { x: SLOT.right + 0.7, y: 9.5 }, { x: SLOT.right, y: 9.5 }],
    },
  ],
  blocks: [{ x: WEDGE.x, y: slope(WEDGE.x) + WEDGE.h / 2 + 0.06, w: WEDGE.w, h: WEDGE.h, density: 60, color: WOOD, burns: true }],
  boulders: [{ x: WEDGE.x - WEDGE.w / 2 - ROCK - 0.05, y: slope(WEDGE.x - WEDGE.w / 2 - ROCK) + ROCK * 1.01 + 0.05, r: ROCK, color: STONE }],
  thorns: [
    { points: [{ x: NEAR + 0.1, y: SHELF }, { x: SLOT.left - 0.1, y: SHELF }], height: 0.8 },
    { points: [{ x: SLOT.right + 0.1, y: SHELF }, { x: FAR - 0.1, y: SHELF }], height: 0.8 },
  ],
  clouds: [
    { x: 4, y: 8, scale: 1.2 },
    { x: 12, y: 10.4, scale: 1 },
    { x: 30, y: 8, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
