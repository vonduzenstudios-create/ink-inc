import { WOOD } from '../../art/palette.js';
import { clouds } from '../shapes.js';
import { coast, plank } from './shore.js';

const SEA = -1.6;
const HEAD = { x: 30, y: -0.6 };
const SHELF = { left: 1, right: 10.3, y: 2.6 };
const BALLS = [3, 5.2, 7.4, 9.4];
const CANNON = { x: 11.2, y: 1, angle: 0.95, power: 20.7, bore: 1.15, long: 2.7, loads: true };

/** A giant squid holds the pier. There are a cannon, four cannonballs and a fire, and it takes three good hits. */
export const kraken = {
  id: 'kraken',
  name: 'The Kraken',
  hint: ['Something with a lot of arms lives under this pier. The cannon is empty, but there are balls on the shelf.', 'Push one ball at a time off the shelf into the cannon, and lead a line from the fire to its fuse. Three hits on the head are enough. Then draw a bridge over the gap.'],
  spawn: { x: -0.8, y: 0.85 },
  exit: { x: 48, y: 0 },
  ink: { black: 60 },
  par: 14,
  brushes: ['fineTip', 'pen'],
  time: 120,
  theme: { name: 'ocean', gulls: 2, sky: { amount: 0.85, low: 0xb6c3d8, high: 0x5f7396 }, boats: [{ x: 40, y: 1.2, w: 5 }] },
  bounds: { left: -4, right: 53, bottom: -9, top: 15 },
  fires: [{ x: 8.6, y: 0, w: 1 }],
  cannons: [CANNON],
  water: [{ x: 17, y: SEA, w: 27 }],
  squids: [{ ...HEAD, r: 1.7, hits: 3, flip: true, arms: [{ x: 19.6, y: -0.6, h: 7.6, slams: -1, every: 4, phase: 0 }, { x: 24.4, y: -3, h: 6.4 }, { x: 35.4, y: -3, h: 8.4 }, { x: 39, y: -3, h: 7 }] }],
  balls: BALLS.map((x) => ({ x, y: SHELF.y + 0.46, r: 0.45, kind: 'cannonball' })),
  solids: [
    coast([[-3, 0], [18, 0], [18, -8], [43, -8], [43, 0], [52, 0]], 24),
    plank(SHELF.left, SHELF.y - 0.5, SHELF.right, SHELF.y),
    // Low bumps that keep the balls from rolling off by themselves.
    ...BALLS.flatMap((x) => [x - 0.45, x + 0.45]).map((x) => ({ color: WOOD, superglue: true, points: [[x - 0.26, SHELF.y - 0.04], [x + 0.26, SHELF.y - 0.04], [x, SHELF.y + 0.1]].map(([px, py]) => ({ x: px, y: py })) })),
    plank(18, -0.5, HEAD.x - 2.2, 0),
    plank(HEAD.x + 2.2, -0.5, 43, 0),
  ],
  clouds: clouds([[4, 11, 1.2], [18, 12, 1.4], [32, 11.5, 1.2], [46, 12, 1.2]]),
};
