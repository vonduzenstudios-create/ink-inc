import { bed } from './land.js';
import { clouds } from './parts.js';
import { hillside, snowball, snowfield } from './winter.js';

const NOOK = { x: 13.4, y: 24, wide: 6 }; // where the key is
const SHELF = 27.4; // what the snowball waits on
const PIT = { left: 84, right: 89.5, y: 9, floor: 3 };
const GATE = 97;

const cracks = [{ x: 34, y: 20.4 }, { x: 48, y: 17 }, { x: 63, y: 13 }].map(({ x, y }) => ({ left: x, right: x + 2.6, y }));
const run = [[NOOK.x + 4.6, NOOK.y]];
for (const { left, right, y } of cracks) run.push(...hillside(run.at(-1)[0], run.at(-1)[1], left, y, 6), [left, y - 3], [right, y - 3], [right, y - 0.15]);
run.push(...hillside(run.at(-1)[0], run.at(-1)[1], PIT.left, PIT.y, 7));

/** The key lies on a scale, and whoever stands there to take it lets a huge snowball loose. Then it is a race down the hill. */
export const lookBehindYou = {
  id: 'look-behind-you',
  name: 'Look Behind You',
  hint: ['The red key is right there, on a blue scale. That can only be a trap.', 'Take the key, then run to the right and don’t stop. Jump over the cracks and over the wide pit at the end, which catches the snowball.'],
  spawn: { x: 21, y: NOOK.y + 0.85 },
  exit: { x: GATE + 5, y: PIT.y },
  ink: { black: 45 },
  par: 15,
  brushes: ['pen'],
  time: 45,
  bounds: { left: -2, right: GATE + 10, bottom: PIT.floor - 1, top: SHELF + 8 },
  solids: [
    snowfield([[-1, SHELF + 1.6], [6.6, SHELF], [7.6, SHELF - 0.2], [NOOK.x - 3.7, NOOK.y], ...run, [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, PIT.y], [GATE + 9, PIT.y]], { sky: SHELF + 18, bottom: -13 }),
  ],
  balls: [snowball(3.6, SHELF + 0.8, 1.5, { most: 2.2 })],
  keys: [{ x: NOOK.x - 2.3, y: NOOK.y + 1.2, lock: 'red' }],
  scales: [{ x: NOOK.x, y: NOOK.y, w: NOOK.wide, needs: 50, lock: 'blue', wire: [[NOOK.x - 1.4, NOOK.y - 0.65], [7.1, NOOK.y - 0.65], [7.1, SHELF - 0.3]] }],
  gates: [{ x: 7.1, y: SHELF - 0.12, h: 1.9, lock: 'blue' }, { x: GATE, y: PIT.y, h: 5, lock: 'red' }],
  thorns: [bed(PIT.left, PIT.right, PIT.floor, 0.8)],
  clouds: clouds([22, 30, 1.3], [42, 24, 1.4], [60, 20.5, 1.2], [78, 17.5, 1.3], [98, 16.5, 1.1]),
  holiday: { snow: 0.7, snowmen: [{ x: 24, y: run[1][1], h: 2.3, way: -1 }, { x: GATE + 7.8, y: PIT.y, h: 2.4, way: -1 }] },
};
