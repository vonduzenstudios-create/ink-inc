import { CLOUD } from '../art/palette.js';
import { glued, land } from './shapes.js';

const START = 2.4;
const WELL = { left: 13, right: 15.4, floor: -6, rim: -0.6 };
const DIP = { left: 19, right: 23.4, floor: -2.8 };
const DRAIN = { left: 21, right: 21.6 }; // in the floor of the basket, narrower than an apple
const SUMP = { left: 17, right: 27, floor: -14, top: -7 };
const VAT = { left: 10.4, right: 21.4, floor: 5.6, top: 10 };
const PIT = { left: 29, right: 36, floor: -5.5, rim: -0.6 };
const DAM = { left: 37.4, right: 38.2, top: 5 };
const LAKE = { right: 52, floor: 0.3, water: 4.4 };
const HIGH = 5;
const SKY = 24;

/**
 * Water in the wrong places. A vat hangs over a dry well with an apple in it, and a lake lies behind a
 * dam, above a pit with another one. Let out, the water lifts the apples to the rims, from where they roll down to
 * the basket. What runs over goes down the drain in its floor. The dry lake is then the way to the door.
 */
export const waterworks = {
  id: 'waterworks',
  name: 'Waterworks',
  hint: ['Apples float. The water is just in the wrong places.', 'Erase a hole in the purple vat right over the well, and one at the foot of the purple dam. The water lifts the apples out.'],
  spawn: { x: 1.5, y: START + 0.85 },
  exit: { x: 58, y: HIGH },
  ink: { black: 210, glue: 30, helium: 24, whiteout: 9 },
  par: 75,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -2, right: 63, bottom: SUMP.floor - 1, top: 16 },
  water: [
    { x: VAT.left + 0.5, y: VAT.top - 0.4, w: VAT.right - VAT.left - 1 },
    { x: DAM.right, y: LAKE.water, w: LAKE.right - DAM.right },
  ],
  winds: [{ x: 9, y: -1.4, w: 11, h: 3, vx: 55 }],
  solids: [
    land(
      [
        [-1, START], [WELL.left, START], [WELL.left, WELL.floor], [WELL.right, WELL.floor], [WELL.right, WELL.rim],
        [DIP.left, WELL.rim - 0.7], [DIP.left, DIP.floor],
        [DRAIN.left, DIP.floor], [DRAIN.left, SUMP.top], [SUMP.left, SUMP.top], [SUMP.left, SUMP.floor],
        [SUMP.right, SUMP.floor], [SUMP.right, SUMP.top], [DRAIN.right, SUMP.top], [DRAIN.right, DIP.floor],
        [DIP.right, DIP.floor], [DIP.right, PIT.rim - 0.9], [PIT.left, PIT.rim], [PIT.left, PIT.floor],
        [PIT.right, PIT.floor], [PIT.right, LAKE.floor], [LAKE.right, LAKE.floor], [LAKE.right, HIGH], [62, HIGH],
      ],
      { bottom: -19, sky: SKY },
    ),
    glued(VAT.left, VAT.floor - 0.6, VAT.right, VAT.floor),
    glued(VAT.left, VAT.floor, VAT.left + 0.5, VAT.top),
    glued(VAT.right - 0.5, VAT.floor, VAT.right, VAT.top),
    glued(DAM.left, LAKE.floor, DAM.right, DAM.top),
  ],
  apples: [
    { x: 14.2, y: WELL.floor + 0.6, r: 0.6, density: 4 },
    { x: 32, y: PIT.floor + 0.6, r: 0.6, density: 8 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 3.8, h: 1.5 },
  clouds: [
    { x: 4, y: 11, scale: 1.2 },
    { x: 26, y: 9.6, scale: 1.4 },
    { x: 43, y: 8.6, scale: 1.2 },
    { x: 58, y: 11.4, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
