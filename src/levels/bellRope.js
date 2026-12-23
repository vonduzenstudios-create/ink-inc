import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';

const EDGE = 9;
const CLIFF = 15;
const TOP = 12;
const FLOOR = -4;
const BEAM = 16.5;

/** A cliff that no trampoline reaches, and a beam over the pit to climb a long rope from. */
export const bellRope = {
  id: 'bell-rope',
  name: 'Bell Rope',
  hint: ['Too high for any trampoline. Is there something up there that a rope could hang from?', 'Start at the purple beam and draw a rope all the way down. Jump on, climb with Up, swing, and leap off.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: CLIFF + 5, y: TOP },
  ink: { black: 27 },
  par: 20,
  brushes: ['fineTip'],
  time: 75,
  bounds: { left: -2, right: CLIFF + 10, bottom: FLOOR - 1, top: 20 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [EDGE, 0], [EDGE, FLOOR], [CLIFF, FLOOR], [CLIFF, TOP], [CLIFF + 9, TOP]], { sky: 28, bottom: -11 }) },
    { color: STONE, superglue: true, points: box(EDGE + 0.5, BEAM, 3, 1.2) },
  ],
  thorns: [bed(EDGE, CLIFF, FLOOR)],
  clouds: [{ x: 4, y: 8, scale: 1.3 }, { x: 6, y: 14.5, scale: 1 }, { x: 19, y: 17, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
