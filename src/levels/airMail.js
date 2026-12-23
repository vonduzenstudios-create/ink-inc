import { CLOUD, GRASS } from '../art/palette.js';
import { bed, land } from './land.js';

const TOP = 7.5;
const EDGE = 9;
const FAR = 22;
const FLOOR = -4;
const BASKET = { left: 28.4, right: 34 };
const SHORE = 1;

/** The wind can carry an apple over the gap, if a balloon takes most of its weight. */
export const airMail = {
  id: 'air-mail',
  name: 'Air Mail',
  hint: ['The apple goes in the basket, a long way off. The wind could carry it if it weren’t so heavy.', 'Tie a balloon to the apple. With just enough helium it drifts across and sinks slowly.'],
  spawn: { x: 1.5, y: TOP + 0.85 },
  exit: { x: 25, y: SHORE },
  ink: { black: 48, helium: 24 },
  par: 26,
  brushes: ['fineTip', 'pen'],
  time: 120,
  bounds: { left: -2, right: 35, bottom: FLOOR - 1, top: 19 },
  winds: [{ x: 7.5, y: FLOOR, w: 20, h: 23, vx: 8, gust: 0.15, shelter: 0 }],
  solids: [
    {
      color: GRASS,
      points: land([[-1, TOP], [EDGE, TOP], [EDGE, FLOOR], [FAR, FLOOR], [FAR, SHORE], [26.4, SHORE], [BASKET.left, 0], [BASKET.left, -1.1], [BASKET.right, -1.1]], { sky: 26, bottom: -11 }),
    },
  ],
  thorns: [bed(EDGE, FAR, FLOOR)],
  apples: [{ x: 4.6, y: TOP + 0.6, r: 0.6 }],
  basket: { x: (BASKET.left + BASKET.right) / 2, y: -1.1, w: BASKET.right - BASKET.left - 0.4, h: 1.1 },
  clouds: [{ x: 4, y: 13, scale: 1.2 }, { x: 14, y: 12, scale: 1.3 }, { x: 24, y: 13.4, scale: 1.1 }, { x: 31.5, y: 8.4, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
