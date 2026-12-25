import { STONE } from '../../art/palette.js';
import { box, yard } from '../shapes.js';
import { bricks } from '../toys.js';
import { LUNAR, MOON } from './kit.js';

const falls = (x, after, every = 3.4) => ({ x: x + 14, y: 34, r: 0.7, vx: -5.6, vy: -13.6, every, after });

/** Rocks rain from the sky. That is a danger, until a wall is in the way: then one of them can knock. */
export const meteorShower = {
  id: 'meteor-shower',
  name: 'Meteor Shower',
  hint: ['It is raining rocks. Run in between, or draw a roof. And what would happen if one hit that brick wall?', 'The purple ledge keeps the rocks off the brick wall. Erase a gap in it, step back, and let the sky do the digging.'],
  spawn: { x: 0, y: 0.85 },
  exit: { x: 74, y: 0 },
  ink: { black: 40, whiteout: 14 },
  par: 8,
  brushes: ['marker'],
  time: 100,
  gravity: LUNAR,
  theme: { name: 'space', sky: { low: 0xf2c9a8, high: 0x7a62b0 }, far: [{ x: 22, y: 19, r: 3, kind: 'moon' }, { x: 60, y: 22, r: 2, kind: 'ringed' }], shooting: 0 },
  bounds: { left: -3, right: 80, bottom: -3, top: 32 },
  solids: [
    { ...yard([[-3, 0], [80, 0]], 46), color: MOON, permanent: true },
    { color: MOON, superglue: true, permanent: true, points: box(48, 4.2, 53, 40) },
    { color: STONE, superglue: true, points: box(38, 8, 48, 9.2) },
  ],
  blocks: bricks(48.3, 0, 3, 7, { density: 26 }),
  meteors: [falls(9, 1), falls(14, 2.1), falls(19, 0.4), falls(24, 1.6), falls(29, 2.8), { x: 30, y: 34, r: 1, vx: 8, vy: -14.6, every: 4, after: 2 }],
};
