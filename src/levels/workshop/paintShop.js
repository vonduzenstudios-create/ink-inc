import { STONE } from '../../art/palette.js';
import { glued, yard } from '../shapes.js';
import { gift, indoors } from './look.js';

const TANK = { left: 2, right: 12, bottom: 6.4, water: 11.2 };
const SHAFT = { left: 13.2, right: 15.2, bottom: 0.6, rim: 7.2 };
const DRAIN = { left: 16.6, right: 27, floor: -7 };
const SKY = 26;
const shape = (...points) => ({ color: STONE, superglue: true, points: points.map(([x, y]) => ({ x, y })) });

/** Presents at the bottom of a deep shaft, and a tank full of water beside it. Presents float, and the belt lets the water through. */
export const paintShop = {
  id: 'wash-and-wrap',
  name: 'Wash and Wrap',
  hint: ['Three presents fell down the shaft, and a stone lid lies on top. They would float, if there were water in there.', 'Cut the lid off with correction fluid. Then cut a hole in the wall between the tank and the shaft, low down in the tank.'],
  spawn: { x: 36.5, y: 0.85 },
  exit: { x: 45, y: 0 },
  ink: { whiteout: 36 },
  par: 12,
  brushes: [],
  time: 75,
  bounds: { left: -2, right: 48, bottom: DRAIN.floor - 1, top: 15 },
  water: [{ x: TANK.left, y: TANK.water, w: TANK.right - TANK.left }],
  solids: [
    yard([[-1, 0], [DRAIN.left, 0], [DRAIN.left, DRAIN.floor], [DRAIN.right, DRAIN.floor], [DRAIN.right, 0], [47, 0]], SKY),
    shape([-1, 0], [SHAFT.right + 1.2, 0], [SHAFT.right + 1.2, SHAFT.rim - 0.5], [SHAFT.right, SHAFT.rim], [SHAFT.right, SHAFT.bottom], [SHAFT.left, SHAFT.bottom], [SHAFT.left, 12], [TANK.right, 12], [TANK.right, TANK.bottom], [TANK.left, TANK.bottom], [TANK.left, 12], [-1, 12]),
    glued(SHAFT.left, 5.4, SHAFT.right, 6),
  ],
  belts: [{ x: 23, y: 6, w: 13, speed: 2.4 }],
  apples: [0, 1, 2].map((i) => gift((SHAFT.left + SHAFT.right) / 2, SHAFT.bottom + i * 0.92, i, { w: 0.9, density: 7 })),
  basket: { x: 32, y: 0, w: 3.6, h: 1.9, sack: true },
  ...indoors([[17, 11], [25, 11.6], [33, 11], [40, 11.6], [46.5, 11]]),
};
