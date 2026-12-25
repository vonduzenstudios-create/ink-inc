import { STONE, WOOD } from '../../art/palette.js';
import { CHOCOLATE } from '../../core/easter/chocolate.js';
import { clouds } from '../parts.js';
import { land } from '../land.js';
import { stuck } from './garden.js';

const ROOF = 9;
const TUNNEL = 3.3;
const LIFT = { x: 37, h: 4.6, w: 1.7 };

/** Chocolate that is in the way melts over a fire, and what stands on it comes down with it. */
export const chocolateFactory = {
  id: 'chocolate-factory',
  name: 'Chocolate Factory',
  hint: ['The factory is full of chocolate that is in the way. There is a fire by the entrance, and a fine line burns like a fuse.', 'Tie a fine line from the fire to the cold stove under the bunny. Once the bunny is gone, put the fire out with water. Do the same with the pillar under the high plank.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 47, y: 0 },
  ink: { black: 60, watercolor: 14 },
  par: 24,
  brushes: ['fineTip'],
  time: 150,
  bounds: { left: -2, right: 51.5, bottom: -2, top: 11 },
  theme: { name: 'easter', indoors: true, bare: true },
  solids: [
    { color: WOOD, points: land([[-1, 0], [50.5, 0]], { sky: 22, bottom: -9 }) },
    stuck(-1, ROOF, 50.5, ROOF + 1),
    stuck(10.5, TUNNEL, 20.5, ROOF, { color: CHOCOLATE }),
    stuck(41, 3, 42.6, ROOF),
  ],
  fires: [{ x: 6, y: 0, w: 1.4 }, { x: 15.5, y: 0, w: 2, out: true }, { x: LIFT.x, y: 0, w: 1.8, out: true }, { x: 30.5, y: 0, w: 1.4 }],
  blocks: [
    { x: 15.5, y: 1.55, w: 2.4, h: 3.1, choco: true, bunny: true },
    { x: LIFT.x, y: LIFT.h / 2, w: LIFT.w, h: LIFT.h, choco: true },
    { x: LIFT.x, y: LIFT.h + 0.2, w: 4.4, h: 0.4, density: 40, color: STONE },
  ],
  belts: [{ x: 24.5, y: 0.35, w: 6, speed: -5 }],
  keys: [{ x: LIFT.x, y: LIFT.h + 1.4, lock: 'blue' }],
  gates: [{ x: 41.8, y: 0, h: 3, lock: 'blue' }],
  eggs: [{ x: 18.8, y: 0.42 }, { x: 24.5, y: 3.2 }],
};
