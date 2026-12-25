import { clouds } from './parts.js';
import { snowball, snowfield } from './winter.js';

const LEFT = { x: 4, y: 5.4 };
const RIGHT = { x: 30, y: 6.7 };
const STEP = { w: 1.1, y: 0.35 }; // keeps the snowball off the walls, so that there is always room to get behind it
const GATE = RIGHT.x + 4;

/** Two ledges that are too high. A snowball that was rolled around the yard for long enough is a step to them. */
export const carrotNose = {
  id: 'carrot-nose',
  name: 'Carrot Nose',
  hint: ['The key is up on the left, the door up on the right, and both walls are too high. There is plenty of snow, though.', 'Roll the snowball back and forth until it is taller than you are. Park it against a wall, climb on top and jump for the ledge.'],
  spawn: { x: 13, y: 0.85 },
  exit: { x: GATE + 4, y: RIGHT.y },
  ink: { black: 9 },
  par: 4,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: GATE + 9, bottom: -2, top: 15 },
  solids: [
    snowfield([[-1, LEFT.y], [LEFT.x, LEFT.y], [LEFT.x, STEP.y], [LEFT.x + STEP.w, STEP.y], [LEFT.x + STEP.w, 0], [RIGHT.x - STEP.w, 0], [RIGHT.x - STEP.w, STEP.y], [RIGHT.x, STEP.y], [RIGHT.x, RIGHT.y], [GATE + 8, RIGHT.y]], { sky: 25, bottom: -10 }),
  ],
  balls: [snowball(17, 0, 0.45, { most: 1.75 })],
  keys: [{ x: 1.2, y: LEFT.y + 0.9, lock: 'red' }],
  gates: [{ x: GATE, y: RIGHT.y, h: 5, lock: 'red' }],
  clouds: clouds([9, 10.5, 1.3], [20, 12, 1.2], [36, 13, 1.1]),
  holiday: { snow: 0.6, snowmen: [{ x: 2.9, y: LEFT.y, h: 2.2 }, { x: 22, y: 0, h: 2.8, way: -1, scarf: 0x3f9360 }] },
};
