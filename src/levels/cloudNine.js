import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { box } from './land.js';

const RIGHT = 16;
const SHELF = 4.8;
const SPILL = { bottom: 10, top: 13 };
const CHIMNEY = { left: 11, right: 13.2, bottom: 6.8, top: 14.4 };
const TOP = 25;
const EAVE = 12.6; // where the highest ledge starts
const SKY = 42;

/**
 * Two flights with a coffee spill between them, which no balloon gets through. Under it a balloon only
 * reaches the shelf. From there the player goes up the chimney without any ink, and flies on.
 */
export const cloudNine = {
  id: 'cloud-nine',
  name: 'Cloud Nine',
  hint: ['No balloon gets through that coffee, but you do. Two walls close together are as good as stairs.', 'Fly to the shelf, jump from wall to wall up the chimney, and draw a second balloon on top of the purple blocks.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: RIGHT + 4.5, y: TOP },
  ink: { black: 90, helium: 72 },
  par: 58,
  brushes: ['fineTip', 'pen'],
  time: 180,
  bounds: { left: -2, right: RIGHT + 9, bottom: -1, top: 38 },
  solids: [
    { color: GRASS, points: [{ x: -8, y: -9 }, { x: RIGHT, y: -9 }, { x: RIGHT, y: 0 }, { x: -1, y: 0 }, { x: -1, y: SKY }, { x: -8, y: SKY }] },
    {
      color: STONE,
      points: [
        { x: RIGHT, y: -9 }, { x: RIGHT + 15, y: -9 }, { x: RIGHT + 15, y: SKY }, { x: RIGHT + 8, y: SKY }, { x: RIGHT + 8, y: TOP }, { x: EAVE, y: TOP },
        { x: EAVE, y: TOP - 0.8 }, { x: RIGHT, y: TOP - 0.8 }, { x: RIGHT, y: SHELF }, { x: 9.6, y: SHELF }, { x: 9.6, y: SHELF - 0.8 }, { x: RIGHT, y: SHELF - 0.8 },
      ],
    },
    { color: STONE, superglue: true, points: box(4, CHIMNEY.top - 0.8, CHIMNEY.left - 5, 0.8) },
    { color: STONE, superglue: true, points: box(CHIMNEY.left - 1, CHIMNEY.bottom, 1, CHIMNEY.top - CHIMNEY.bottom) },
    { color: STONE, superglue: true, points: box(CHIMNEY.right, CHIMNEY.bottom, RIGHT - CHIMNEY.right, CHIMNEY.top + 2 - CHIMNEY.bottom) },
  ],
  stains: [{ x: -0.8, y: SPILL.bottom, w: CHIMNEY.left - 0.2, h: SPILL.top - SPILL.bottom }],
  clouds: [{ x: 3, y: 6.5, scale: 1.1 }, { x: 3, y: 18, scale: 1.2 }, { x: 5.5, y: 22.6, scale: 1.4 }, { x: 3.5, y: 30, scale: 1.2 }, { x: 20, y: 32.5, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
