import { STONE } from '../art/palette.js';
import { clouds, thornsOn, yard } from './shapes.js';

const HIGH = 6;
const HILL = 7; // a run-up, so that the rock gets over the end of a drawn line
const SHAFT = 1.8;
const NEAR = 13;
const FAR = 24;
const DIP = { left: 29, right: 33.4, floor: -1.8 };
const LOW = -7;
const ROOF = LOW + 3;
const FLOOR = -11;
const ROCK = 1.1;

/**
 * Two storeys. Upstairs a rock has to fly down a ramp onto the scale at the other end, which opens the gate downstairs. The way there
 * is a shaft behind the start, and the pit has to be crossed again below the ramp.
 */
export const longShot = {
  id: 'long-shot',
  name: 'Long Shot',
  hint: ['Coffee guards the scale over there, and it wants a lot of weight. That rock would do.', 'Draw a marker ramp from the ledge down to the far side and push the rock onto it. Then drop down the shaft on the left, and bridge the pit below.'],
  spawn: { x: 3.4, y: HILL + 0.85 },
  exit: { x: 30.5, y: LOW },
  ink: { black: 330 },
  par: 110,
  brushes: ['pen', 'marker'],
  time: 100,
  bounds: { left: -2, right: 35, bottom: FLOOR - 1, top: 14 },
  solids: [
    yard([[-1, LOW], [NEAR, LOW], [NEAR, FLOOR], [FAR, FLOOR], [FAR, LOW], [DIP.right, LOW]], 22),
    {
      color: STONE,
      superglue: true,
      points: [[SHAFT, ROOF], [NEAR, ROOF], [NEAR, HIGH], [NEAR - 1.6, HIGH], [NEAR - 4.6, HILL], [SHAFT, HILL]].map(([x, y]) => ({ x, y })),
    },
    {
      color: STONE,
      superglue: true,
      points: [[FAR, ROOF], [DIP.right, ROOF], [DIP.right, DIP.floor], [DIP.left, DIP.floor], [DIP.left - 1.5, 0], [FAR, 0]].map(([x, y]) => ({ x, y })),
    },
  ],
  gates: [{ x: 8, y: LOW, h: 3, lock: 'red' }],
  scales: [{ x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 3.6, needs: 250, lock: 'red' }],
  boulders: [{ x: 6.4, y: HILL + ROCK, r: ROCK, color: STONE }],
  stains: [{ x: 27.6, y: DIP.floor - 0.4, w: 5.8, h: 8.5 }],
  thorns: [thornsOn(NEAR, FAR, FLOOR)],
  bookmarks: [{ x: 4, y: LOW }],
  clouds: clouds([[4, 11.8, 1.2], [18, 10.4, 1.4], [28, 11.4, 1.1]]),
};
