import { APPLE, STONE } from '../../art/palette.js';
import { box, yard } from '../shapes.js';
import { BLUE, GOLD, LUNAR, MINT, MOON, RUST } from './kit.js';

const COLORS = [RUST, GOLD, BLUE, MINT, APPLE, STONE];
const rubble = Array.from({ length: 48 }, (_, i) => ({ x: 21.6 + (i % 12) * 1.12, y: 0.5 + Math.floor(i / 12) * 1.02, w: 1, h: 1, density: 14, color: COLORS[(i * 5 + Math.floor(i / 12) * 2) % 6], friction: 0.1 }));

/** A tunnel full of rubble, and a black hole over it that would like to have it. */
export const eventHorizon = {
  id: 'event-horizon',
  name: 'Event Horizon',
  hint: ['The tunnel is full of rubble, and a black hole hangs over it. One of these problems could solve the other.', 'Erase a hole in the purple roof, and stay away until everything has fallen up. Then run, before you do too.'],
  spawn: { x: 0, y: 0.85 },
  exit: { x: 54, y: 0 },
  ink: { whiteout: 20 },
  par: 8,
  brushes: [],
  time: 70,
  gravity: LUNAR,
  theme: { name: 'space', sky: { low: 0xc9a6e6, high: 0x5f5aa8 }, far: [{ x: 3, y: 17, r: 2, kind: 'ringed' }] },
  bounds: { left: -3, right: 60, bottom: -3, top: 26 },
  solids: [
    { ...yard([[-3, 0], [60, 0]], 40), color: MOON, permanent: true },
    { color: STONE, superglue: true, points: box(21, 4.3, 35, 5.4) },
    { color: MOON, superglue: true, permanent: true, points: box(16, 4.3, 21, 34) },
    { color: MOON, superglue: true, permanent: true, points: box(35, 4.3, 40, 34) },
  ],
  blocks: rubble,
  holes: [{ x: 28, y: 16, r: 2.4, pull: 3.2, reach: 17 }],
};
