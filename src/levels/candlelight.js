import { branch, GLASS, room, slope, stuck, SUGAR } from './indoors.js';

const R = 1.05;
const PITS = [[7.2, 10.4], [25.6, 28.8]];
const DEEP = -0.9;
const GATE = 33;
const HIGH = 8.6;
const LOW = 8.05;
const at = (x) => LOW + ((x - 11) / 5) * (HIGH - LOW); // the height of the left branch
const CANDLE = { x: 12.6, w: 0.95, h: 1.25 };

const candle = (x, y) => ({ x, y: y + CANDLE.h / 2 + 0.03, w: CANDLE.w, h: CANDLE.h, density: 90, color: SUGAR, candy: true, burns: true });
const middle = 18; // the trunk. Everything on the right is the left side in a mirror
const rock = (x) => ({ x, y: at(13 + R) + R * 1.02 + 0.04, r: R, bauble: true });

/** A candle holds back an ornament on each side of the tree. Light both with one long wick, and both scales go down. */
export const candlelight = {
  id: 'candlelight',
  name: 'Candlelight',
  hint: ['Two striped candles hold back two big ornaments, and the gate wants both of them on the red scales. One fire is enough, with a long wick.', 'Draw a rope from the fire up to the left candle. Draw another one from there over the top branch and down to the right candle. Then wait in the middle, under the tree.'],
  spawn: { x: 18, y: 0.85 },
  exit: { x: 37, y: 0 },
  ink: { black: 60 },
  par: 30,
  brushes: ['fineTip', 'pen'],
  time: 120,
  bounds: { left: -2, right: 42, bottom: -2.5, top: 17 },
  holiday: { indoors: true },
  fires: [{ x: 14.6, y: 0, w: 1.4 }],
  solids: [
    room([[-1, 0], ...PITS.flatMap(([left, right]) => [[left, 0], [left, DEEP], [right, DEEP], [right, 0]]), [41, 0]], 25, -10),
    slope(11, LOW, 16, HIGH),
    slope(20, HIGH, 25, LOW),
    branch(13.4, 22.6, 11.8),
    stuck(5.8, 3, 6.4, 12),
    stuck(29.6, 3, 30.2, 12),
    stuck(GATE - 0.9, 3, GATE + 0.9, 25),
  ],
  blocks: [candle(CANDLE.x, at(CANDLE.x)), candle(2 * middle - CANDLE.x, at(CANDLE.x))],
  boulders: [{ ...rock(CANDLE.x + CANDLE.w / 2 + R + 0.06), color: GLASS[0] }, { ...rock(2 * middle - CANDLE.x - CANDLE.w / 2 - R - 0.06), color: GLASS[1] }],
  scales: PITS.map(([left, right], i) => ({ x: (left + right) / 2, y: DEEP, needs: 250, lock: 'red', ...(i && { wire: [[right + 0.3, -1.5], [GATE, -1.5], [GATE, -0.1]] }) })),
  gates: [{ x: GATE, y: 0, h: 3, lock: 'red' }],
  trees: [{ x: middle, y: 0, h: 16 }],
};
