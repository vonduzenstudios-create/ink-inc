import { smooth, thornsOn, yard } from '../shapes.js';
import { LUNAR, MOON } from './kit.js';

const TOP = 13;
const FAR = 6;
const PIT = -4;

/** The first steps on the moon: jumps go three times as high and far here. A cliff and a chasm are still too much. */
export const oneSmallStep = {
  id: 'one-small-step',
  name: 'One Small Step',
  hint: ['On the moon you weigh a third of what you do at home. Take a run-up and jump: it is a giant leap.', 'The cliff is just too high: lean a line on it and leap from there. The chasm takes two leaps, so lay a line across the two needles in it and land on that.'],
  spawn: { x: 1, y: 0.85 },
  exit: { x: 96, y: FAR },
  ink: { black: 60 },
  par: 22,
  brushes: ['pen'],
  time: 80,
  gravity: LUNAR,
  theme: { name: 'space', far: [{ x: 58, y: 24, r: 5, kind: 'earth' }, { x: 16, y: 21, r: 1.8, kind: 'ringed' }] },
  bounds: { left: -2, right: 101, bottom: -6, top: 30 },
  solids: [
    { ...yard([[-2, 0], [9, 0], ...smooth([[9, 0], [10, -0.6], [13, -3.6], [17, -4.6], [21, -3.6], [24, -0.6], [25, 0]]), [36, 0], [36, TOP], [48, TOP], [48, PIT], [64, PIT], [65, PIT + 4], [65.8, 10], [66.6, PIT + 3], [69, PIT + 3], [69.8, 10], [70.6, PIT + 4], [71.6, PIT], [87, PIT], [87, FAR], [101, FAR]], 44), color: MOON, permanent: true },
  ],
  thorns: [thornsOn(48, 64, PIT, 1.2), thornsOn(66.6, 69, PIT + 3, 1.2), thornsOn(71.6, 87, PIT, 1.2)],
};
