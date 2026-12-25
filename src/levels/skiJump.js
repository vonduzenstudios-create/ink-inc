import { bed } from './land.js';
import { clouds } from './parts.js';
import { hillside, iced, snowfield } from './winter.js';

const TOP = 27;
const FIRST = { x: 25, y: 14.6, far: 35.5 }; // where the ice ends, and the other side
const SECOND = { x: 60, y: 6.4, far: 71 };
const DOWN = 1.5; // the ground at the end
const PIT = 6; // how deep the pits are
const GATE = 85;

const upper = [[5, TOP], ...hillside(5, TOP, 21.5, 13.8, 14), [23.3, 14], [FIRST.x, FIRST.y]];
const lower = [[FIRST.far, 12.5], ...hillside(FIRST.far, 12.5, 56.5, 5.5, 14), [58.4, 5.75], [SECOND.x, SECOND.y]];
const under = (line) => line.map(([x, y]) => [x, y - 1.1]);

/** Two slides of ice that end in the air. Nothing to draw: only speed carries the player across, and past the key that hangs over the second pit. */
export const skiJump = {
  id: 'ski-jump',
  name: 'Ski Jump',
  hint: ['Ice is slippery, and downhill it makes you much faster than you can run. Jump at the very end of it!', 'Keep holding right all the way down, and jump off the lip. The key hangs in the air over the second pit: fly right through it.'],
  spawn: { x: 1.5, y: TOP + 0.85 },
  exit: { x: GATE + 6, y: DOWN },
  ink: { black: 9 },
  par: 9,
  brushes: ['pen'],
  time: 45,
  bounds: { left: -2, right: GATE + 11, bottom: DOWN - 4, top: TOP + 10 },
  solids: [
    snowfield([
      [-1, TOP], [5, TOP], ...under(upper).map(([x, y], i) => [x, i ? y : TOP - 1.1]), [FIRST.x, FIRST.y - PIT], [FIRST.far, FIRST.y - PIT],
      ...under(lower), [SECOND.x, DOWN - 2], [SECOND.far, DOWN - 2], [SECOND.far, DOWN], [GATE + 10, DOWN],
    ], { sky: TOP + 20, bottom: -12 }),
    iced(upper),
    iced(lower),
  ],
  keys: [{ x: 65.6, y: 8.8, lock: 'red' }],
  gates: [{ x: GATE, y: DOWN, h: 5, lock: 'red' }],
  thorns: [bed(FIRST.x, FIRST.far, FIRST.y - PIT), bed(SECOND.x, SECOND.far, DOWN - 2)],
  clouds: clouds([14, 31, 1.3], [33, 24, 1.4], [50, 18, 1.2], [70, 14, 1.3], [90, 11, 1.1]),
  holiday: { snow: 0.6, snowmen: [{ x: 3.6, y: TOP, h: 2.2 }, { x: 79.5, y: DOWN, h: 2.6, way: -1, scarf: 0x4f8fd8 }] },
};
