import { CLOUD, GRASS } from '../art/palette.js';

const WELL = { left: 10, right: 13, crest: 14.2, bottom: -5, water: -4, rim: -1.2 };
const CHUTE = { x: 17, y: -2 }; // where the slope beyond the well ends
const FLOOR = -3.3;
const DRAIN = { left: 21, right: 23, bottom: -6.4 };
const FAR = -2;

/**
 * An apple floats at the bottom of a well. Once the water stands near the rim, the wind blows the
 * apple over it and down to the basket. There is too little paint water for that, so other things
 * have to push the water up. With 6 units, pouring alone would do, so this stays scarce. What runs over goes past the basket and into the drain, or the
 * apple would float out again.
 */
export const wishingWell = {
  id: 'wishing-well',
  name: 'Wishing Well',
  hint: ['Whatever sinks in the well makes the water rise. An apple floats.', 'Drop two big circles in the well and fill them with ink, then pour in all of your water. The wind does the rest.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 28, y: FAR },
  ink: { black: 204, watercolor: 5 },
  par: 73,
  brushes: ['pen', 'marker'],
  time: 200,
  bounds: { left: -2, right: 33, bottom: -8, top: 11 },
  water: [{ x: WELL.left, y: WELL.water, w: WELL.crest - WELL.left }],
  winds: [{ x: 6, y: -1.5, w: 14, h: 5, vx: 45 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: 39, y: -14 },
        { x: 39, y: 18 },
        { x: 32, y: 18 },
        { x: 32, y: FAR },
        { x: DRAIN.right, y: FAR },
        { x: DRAIN.right, y: DRAIN.bottom },
        { x: DRAIN.left, y: DRAIN.bottom },
        { x: DRAIN.left, y: FLOOR },
        { x: CHUTE.x, y: FLOOR },
        { x: CHUTE.x, y: CHUTE.y },
        { x: WELL.crest, y: WELL.rim },
        { x: WELL.right, y: WELL.rim - 0.55 },
        { x: WELL.right, y: WELL.bottom },
        { x: WELL.left, y: WELL.bottom },
        { x: WELL.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 18 },
        { x: -8, y: 18 },
      ],
    },
  ],
  apples: [{ x: 11.5, y: WELL.water + 0.2, r: 0.6, density: 7 }],
  basket: { x: 18.5, y: FLOOR, w: 2, h: 1.1 },
  clouds: [
    { x: 6, y: 7, scale: 1.3, color: CLOUD },
    { x: 22, y: 6, scale: 1.2, color: CLOUD },
  ],
};
