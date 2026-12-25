import { clouds } from '../shapes.js';
import { bricks, heap } from '../toys.js';
import { PLANK, coast, gun } from './shore.js';

const GUNS = [gun(9.5, 0, 0.36, { power: 25 }), gun(14.5, 0, 0.42, { power: 22 }), gun(19.5, 0, 0.5, { power: 18.5 })];
const SHIP = 34;
const ROW = { w: 1.15, h: 0.78, density: 16, colors: PLANK };
const END = 64;

/** Three loaded cannons, one fire, and a pirate ship that lies on the beach right in the way. */
export const broadside = {
  id: 'broadside',
  name: 'Broadside',
  hint: ['Pirates on the beach, and somebody left three loaded cannons behind.', 'Lead one long line from the fire over the fuses of all three cannons. Then stay behind them.'],
  spawn: { x: 1, y: 0.85 },
  exit: { x: 58, y: 0 },
  ink: { black: 60 },
  par: 18,
  brushes: ['fineTip', 'pen'],
  time: 70,
  bounds: { left: -2, right: END + 1, bottom: -3, top: 16 },
  fires: [{ x: 5.6, y: 0, w: 1.2 }],
  cannons: GUNS.map(({ cannon }) => cannon),
  balls: [...GUNS.map(({ ball }) => ball), ...heap(SHIP + 2.5, 3.95, 7, 4, 0.3, [0xf2b632]).map((coin) => ({ ...coin, kind: 'coin' }))],
  blocks: [
    ...bricks(SHIP, 0, 9, 5, ROW),
    ...bricks(SHIP, 3.9, 2, 5, ROW),
    ...bricks(SHIP + 7 * ROW.w, 3.9, 2, 6, ROW),
    { x: SHIP + ROW.w, y: 3.9 + 5 * ROW.h + 2.6, h: 5.2, mast: true },
  ],
  solids: [coast([[-1, 0], [END, 0]], 26)],
  clouds: clouds([[4, 11, 1.2], [16, 13, 1.4], [28, 11.5, 1.1], [52, 12.5, 1.4]]),
};
