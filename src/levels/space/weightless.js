import { box, thornsOn } from '../shapes.js';
import { HULL } from './kit.js';

const wall = (...sides) => ({ color: HULL, superglue: true, permanent: true, points: box(...sides) });

/** Hardly any gravity: whoever jumps glides, and a line drawn in the air stays there for long enough to jump off it. */
export const weightless = {
  id: 'weightless',
  name: 'Weightless',
  hint: ['One jump, and you glide. So does everything else: a line that you draw in the air just stays there.', 'Draw a short line under your own feet before you come down on the spikes, and jump again from that.'],
  spawn: { x: 1, y: 0.85 },
  exit: { x: 71, y: 0 },
  ink: { black: 45 },
  par: 10,
  brushes: ['pen'],
  time: 50,
  gravity: 0.1,
  theme: { name: 'space', bare: true, shooting: 0, rooms: [{ x: -3, y: 0, w: 78, h: 7 }], windows: [[7, 3.6, 1.2], [18, 3.8, 1.7], [31, 3.8, 1.7], [44, 3.8, 1.7], [57, 3.8, 1.7]].map(([x, y, r]) => ({ x, y, r })) },
  bounds: { left: -3, right: 75, bottom: -3, top: 9 },
  solids: [wall(-12, -12, 84, 0), wall(-12, 7, 84, 20), wall(-12, 0, -3, 7), wall(75, 0, 84, 7)],
  thorns: [thornsOn(5, 66, 0, 1.1)],
  balls: [{ x: 14, y: 4, r: 0.6, kind: 'beach' }, { x: 40, y: 5, r: 0.6, kind: 'beach' }],
};
