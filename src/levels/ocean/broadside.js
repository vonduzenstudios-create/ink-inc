import { clouds } from '../shapes.js';
import { bricks, heap } from '../toys.js';
import { PLANK, coast, gun, plank } from './shore.js';

const GUNS = [gun(9.5, 0, 0.36, { power: 27.5 }), gun(14.5, 0, 0.42, { power: 24 }), gun(19.5, 0, 0.5, { power: 20.5 })];
const SHIP = 34;
const ROW = { w: 1.15, h: 0.78, density: 16, colors: PLANK, costume: 'boards' };
const DECK = 4 * ROW.h;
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
  theme: { name: 'ocean', sun: { x: 12, y: 11.6 }, palms: [{ x: 26.5, y: 0, h: 5.4 }, { x: 53, y: 0, h: 5 }, { x: 61.4, y: 0, h: 5.6, lean: -1 }], gulls: 4 },
  bounds: { left: -2, right: END + 1, bottom: -3, top: 16 },
  fires: [{ x: 5.2, y: 3, w: 1.2 }],
  cannons: GUNS.map(({ cannon }) => cannon),
  balls: [...GUNS.map(({ ball }) => ball), ...heap(SHIP + 2.7, DECK + 0.05, 6, 3, 0.3, [0xf2b632]).map((coin) => ({ ...coin, kind: 'coin' }))],
  blocks: [
    ...bricks(SHIP, 0, 9, 4, ROW),
    ...bricks(SHIP, DECK, 2, 5, ROW),
    ...bricks(SHIP + 7 * ROW.w, DECK, 2, 6, ROW),
    { x: SHIP + ROW.w, y: DECK + 5 * ROW.h + 2.6, w: 0.4, h: 5.2, mast: true },
  ],
  solids: [coast([[-1, 0], [END, 0]], 26), plank(3.8, 2.4, 6.6, 3)],
  clouds: clouds([[4, 11, 1.2], [16, 13, 1.4], [28, 11.5, 1.1], [52, 12.5, 1.4]]),
};
