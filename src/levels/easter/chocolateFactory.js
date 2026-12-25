import { STONE, WOOD } from '../../art/palette.js';
import { CHOCOLATE } from '../../core/easter/chocolate.js';
import { land } from '../land.js';
import { egg, slot, stuck, sunk } from './garden.js';

const ROOF = 9;
const TUNNEL = 3.3;
const LIFT = { x: 37, h: 4.6, w: 1.7 };
const NEST = 43.4;

/** Chocolate that is in the way melts over a fire, and what stands on it comes down with it. */
export const chocolateFactory = {
  id: 'chocolate-factory',
  name: 'Chocolate Factory',
  hint: ['The factory is full of chocolate that is in the way. There is a fire by the entrance, and a fine line burns like a fuse.', 'Tie a fine line from the fire to the cold stove under the bunny. What melts puts out the fire under it. Do the same with the pillar, and the egg on it comes down.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 47.2, y: 0 },
  ink: { black: 45 },
  par: 15,
  brushes: ['fineTip'],
  time: 150,
  bounds: { left: -2, right: 51.5, bottom: -2, top: 11 },
  theme: { name: 'easter', indoors: { x: -1, y: 0, w: 51.5, h: ROOF }, bare: true },
  solids: [
    { color: WOOD, points: land([[-1, 0], ...slot(NEST), [49.4, 0], [50.5, 0.9]], { sky: ROOF + 6, bottom: -9 }) },
    stuck(-1, ROOF, 50.5, ROOF + 6),
    stuck(10.5, TUNNEL, 20.5, ROOF, { color: CHOCOLATE }),
  ],
  fires: [{ x: 9.8, y: 0, w: 1.4 }, { x: 15.5, y: 0, w: 3, out: true }, { x: LIFT.x, y: 0, w: 2.8, out: true }, { x: 31.6, y: 0, w: 1.4 }],
  blocks: [
    { x: 15.5, y: 1.55, w: 2.4, h: 3.1, choco: true, bunny: true },
    { x: LIFT.x, y: LIFT.h / 2, w: LIFT.w, h: LIFT.h, choco: true },
    { x: LIFT.x, y: LIFT.h + 0.2, w: 2.8, h: 0.4, density: 85, friction: 1, color: STONE },
  ],
  bookmarks: [{ x: 21.6, y: 0 }],
  belts: [{ x: 24.5, y: 0.35, w: 6, speed: -5 }],
  apples: [egg(LIFT.x, LIFT.h + 0.4, { color: 0xf2b632 })],
  baskets: [sunk(NEST)],
  eggs: [{ x: 18.8, y: 0.42 }, { x: 24.5, y: 3.2 }],
};
