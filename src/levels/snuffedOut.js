import { clouds } from './parts.js';
import { snowball, snowfield, stuck } from './winter.js';

const STEPS = [[13, 19], [34, 40], [55, 61]]; // where the ground goes up, each time by RISE
const RISE = 1.4;
const FIRES = [[23, 1, 5.5], [44, 2, 5.5], [67, 3, 4.4], [73, 3, 4.4]]; // where, how many steps up, and how wide: too far to jump
const TOP = STEPS.length * RISE;
const CAVE = { left: 63, right: 77, high: 3.2 };

/** Campfires block the way. A big snowball puts one out, but melts a little each time, so it has to grow again in between. */
export const snuffedOut = {
  id: 'snuffed-out',
  name: 'Snuffed Out',
  hint: ['Four campfires, and nothing to put them out with except all this snow.', 'Roll the snowball around until it is big, then push it over a fire. Each fire melts some of it. The cave has two fires and no snow, so go in with a big one.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 82, y: TOP },
  ink: { black: 9 },
  par: 9,
  brushes: ['pen'],
  time: 100,
  bounds: { left: -2, right: 88, bottom: -2, top: 17 },
  fires: FIRES.map(([x, up, w]) => ({ x, y: up * RISE, w })),
  solids: [
    snowfield([[-1, 0], ...STEPS.flatMap(([from, to], i) => [[from, i * RISE], [to, (i + 1) * RISE]]), [87, TOP]], { sky: 26, bottom: -10 }),
    stuck(CAVE.left, TOP + CAVE.high, CAVE.right - CAVE.left, 7),
  ],
  balls: [snowball(5, 0, 0.35, { most: 1.4 })],
  clouds: clouds([8, 8.5, 1.3], [30, 11.5, 1.2], [48, 9.5, 1], [79, 13, 1.2]),
  holiday: { snow: 0.5, night: 0.75, moon: { x: 14, y: 9.5, r: 1.2 }, snowmen: [{ x: 52, y: 2 * RISE, h: 2.6 }], lights: [[[CAVE.left, 10], [CAVE.left + 4.5, 10.6], [CAVE.right - 4.5, 10.6], [CAVE.right, 10]]] },
};
