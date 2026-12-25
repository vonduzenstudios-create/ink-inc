import { bed } from './land.js';
import { clouds } from './parts.js';
import { hillside, iced, snowfield } from './winter.js';

const TOP = 20;
const JUMP = { x: 45, y: 6.8, far: 53.5, down: 3.6 };
const run = [[8, TOP], ...hillside(8, TOP, 41, 6, 18), [43, 6.2], [JUMP.x, JUMP.y]];
const last = [[JUMP.far, JUMP.down], ...hillside(JUMP.far, JUMP.down, 74, 0, 8), [84, 0]];
const under = (line) => line.map(([x, y]) => [x, y - 1.1]);
const thornsAlong = (line) => ({ points: line.map(([x, y]) => ({ x, y })), height: 0.6 });

/** A long run of ice full of thorns, with a jump at the end. Whatever the player draws to sit on is a sled. */
export const sledRun = {
  id: 'sled-run',
  name: 'Sled Run',
  hint: ['The run is pure ice, but full of thorns. You need something to sit on.', 'Draw a long low box, taller than the thorns, at the edge of the ice. Push it off and jump on, and stay in the middle over the jump.'],
  spawn: { x: 1.5, y: TOP + 0.85 },
  exit: { x: 92, y: 0 },
  ink: { black: 108 },
  par: 36,
  brushes: ['pen', 'marker'],
  time: 60,
  bounds: { left: -2, right: 97, bottom: -4, top: TOP + 10 },
  solids: [
    snowfield([[-1, TOP], [8, TOP], ...under(run), [JUMP.x, -2], [JUMP.far, -2], ...under(last), [84, 0], [96, 0]], { sky: TOP + 20, bottom: -14 }),
    iced(run),
    iced(last),
  ],
  thorns: [thornsAlong(run.slice(2, -2)), bed(JUMP.x, JUMP.far, -2), thornsAlong(last.slice(2))],
  clouds: clouds([16, 25, 1.3], [32, 18, 1.4], [52, 14, 1.2], [70, 9.5, 1.3], [88, 9, 1.1]),
  holiday: { snow: 0.7, snowmen: [{ x: 4, y: TOP, h: 2.2 }, { x: 89, y: 0, h: 2.8, way: -1 }] },
};
