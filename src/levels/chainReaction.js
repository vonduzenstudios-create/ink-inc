import { CLOUD, STONE, WOOD } from '../art/palette.js';
import { box, glued, land, thornsOn } from './shapes.js';

const NEAR = 18.5;
const SLOT = { left: 22, right: 25.8, floor: -3.1 };
const SHELF = -1.2; // the thorny ground on both sides of the slot
const FAR = 28.4;
const ROCK = 1.55;
const RAMP = { left: 14.5, right: 21.6, high: 6.4, low: 5.4, thick: 0.6 };
const WEDGE = { x: 19.6, w: 0.8, h: 1.3 };
const TUNNEL = { left: 34, right: 41, y: 2.2 };
const SLIDE = { left: 44, right: 52.4, high: 6.6, low: 5.6 };
const STOP = { x: 51.4, w: 0.7, h: 1.2 };
const DIP = { left: 53.6, right: 60, floor: -1.7 };
const PIPE = { x: 57.6, half: 0.62, bottom: 4, top: 8 };
const SKY = 22;

const along = ({ left, right, high, low }) => (x) => high + ((x - left) / (right - left)) * (low - high);
const rampAt = along(RAMP);
const slideAt = along(SLIDE);
const slab = ({ left, right, high, low }, thick) => ({
  color: STONE,
  superglue: true,
  points: [{ x: left, y: high - thick }, { x: right, y: low - thick }, { x: right, y: low }, { x: left, y: high }],
});
const wood = (x, y, w, h, density) => ({ x, y, w, h, density, color: WOOD, burns: true });

/**
 * Everything that is in the way, or in the way of the apples, is held up by wood, and there are three
 * camp fires. Lines burn like fuses: one frees a rock for the gap, one opens the tunnel, and two let the apples go.
 */
export const chainReaction = {
  id: 'chain-reaction',
  name: 'Chain Reaction',
  hint: ['Wood holds up the rock, the tunnel and both apples. Wood burns, and so does ink.', 'Draw a rope with the fine tip from a fire to each block of wood. It burns like a fuse. Don’t stand under the rock.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 65, y: 0 },
  ink: { black: 150, glue: 30, watercolor: 18 },
  par: 45,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 70, bottom: SLOT.floor - 1.5, top: 14 },
  fires: [{ x: 13, y: 0, w: 1.8 }, { x: 31, y: 0, w: 1.8 }, { x: 47, y: 0, w: 1.8 }],
  solids: [
    land(
      [
        [-1, 0], [NEAR, 0], [NEAR, SHELF], [SLOT.left, SHELF], [SLOT.left, SLOT.floor], [SLOT.right, SLOT.floor], [SLOT.right, SHELF], [FAR, SHELF], [FAR, 0],
        [DIP.left, 0], [DIP.left, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0], [69, 0],
      ],
      { bottom: -11, sky: SKY },
    ),
    slab(RAMP, RAMP.thick),
    glued(SLOT.right, 4.8, SLOT.right + 0.7, 9.5), // stops the rock over the slot
    { color: STONE, superglue: true, points: box(TUNNEL.left, TUNNEL.y, TUNNEL.right, SKY) },
    slab(SLIDE, 0.5),
    glued(PIPE.x - PIPE.half - 0.5, PIPE.bottom, PIPE.x - PIPE.half, PIPE.top),
    glued(PIPE.x + PIPE.half, PIPE.bottom, PIPE.x + PIPE.half + 0.5, PIPE.top),
    // The lips that the wooden plug lies on.
    glued(PIPE.x - PIPE.half - 0.5, PIPE.bottom - 0.4, PIPE.x - 0.52, PIPE.bottom),
    glued(PIPE.x + 0.52, PIPE.bottom - 0.4, PIPE.x + PIPE.half + 0.5, PIPE.bottom),
  ],
  blocks: [
    wood(WEDGE.x, rampAt(WEDGE.x) + WEDGE.h / 2 + 0.06, WEDGE.w, WEDGE.h, 60),
    wood(36.6, 1.03, 2, 2.04, 160),
    wood(38.7, 1.03, 2, 2.04, 160),
    wood(STOP.x, slideAt(STOP.x) + STOP.h / 2 + 0.05, STOP.w, STOP.h, 60),
    wood(PIPE.x, PIPE.bottom + 0.31, 1.16, 0.6, 60),
  ],
  boulders: [{ x: WEDGE.x - WEDGE.w / 2 - ROCK - 0.05, y: rampAt(WEDGE.x - WEDGE.w / 2 - ROCK) + ROCK * 1.01 + 0.05, r: ROCK, color: STONE }],
  apples: [
    { x: STOP.x - STOP.w / 2 - 0.55, y: slideAt(STOP.x - STOP.w / 2 - 0.55) + 0.53, r: 0.5 },
    { x: PIPE.x, y: PIPE.bottom + 1.08, r: 0.46 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 5.6, h: 1.7 },
  thorns: [thornsOn(NEAR, SLOT.left, SHELF, 0.8), thornsOn(SLOT.right, FAR, SHELF, 0.8)],
  bookmarks: [{ x: 29.2, y: 0 }, { x: 43, y: 0 }],
  clouds: [
    { x: 4, y: 8, scale: 1.2 },
    { x: 30, y: 9.4, scale: 1.2 },
    { x: 48, y: 10.4, scale: 1.3 },
    { x: 65, y: 8.6, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
