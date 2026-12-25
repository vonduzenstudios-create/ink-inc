import { STONE } from '../../art/palette.js';
import { box } from '../shapes.js';
import { HULL, LILAC, MINT, MOON, RUST, rock, world } from './kit.js';

const START = world(0, 0, 5, MOON);
const WARM = world(15, 5, 3, RUST);
const KEY = world(16, -10, 2.4, MINT);
const HIT = world(35, 0, 5.5, LILAC);
const BASE = 54;
const TOP = 58;

/** Everything from this chapter on the way back to Earth: little worlds, meteors, and a ship that still has to be lit. */
export const theLongWayHome = {
  id: 'the-long-way-home',
  name: 'The Long Way Home',
  hint: ['That blue thing up there is home. First over the little worlds to the space port, and don’t leave without the key.', 'The key is on the green moon below. Bridge the gap to the port. There, a line from the fire to the ship is as good as a fuse.'],
  spawn: { x: 0, y: 5.85 },
  exit: { x: 62, y: TOP },
  ink: { black: 150 },
  par: 50,
  brushes: ['marker', 'pen'],
  time: 240,
  gravity: 0.6,
  theme: { name: 'space', arrows: false, far: [{ x: 60, y: 73, r: 9, kind: 'earth' }, { x: 26, y: 17, r: 2.6, kind: 'ringed' }, { x: 2, y: 22, r: 3, kind: 'sun' }, { x: 45, y: 36, r: 3, kind: 'moon' }] },
  bounds: { left: -12, right: 98, bottom: -18, top: 76 },
  planets: [START.planet, WARM.planet, KEY.planet, HIT.planet],
  zones: [{ x: 48.5, y: -30, w: 70, h: 130, way: 'down', pull: 0.6 }],
  solids: [
    START.solid, WARM.solid, KEY.solid, HIT.solid,
    { color: HULL, superglue: true, permanent: true, points: box(BASE, -8, 94, 0) },
    { color: HULL, superglue: true, permanent: true, points: box(62, 4, 64, 16) },
    rock(70, 22, 3.6), rock(85, 32, 3.8, 1), rock(71, 43, 3.6, 2),
    { color: MINT, superglue: true, permanent: true, points: box(56, TOP - 1.4, 73, TOP) },
  ],
  bookmarks: [{ x: 15, y: 8 }, { x: 57, y: 0 }],
  keys: [{ x: 16, y: -13.6, lock: 'blue' }],
  gates: [{ x: 63, y: 0, h: 4, lock: 'blue' }],
  meteors: [{ x: 47, y: 34, r: 0.7, vx: -5, vy: -13, every: 3.6, after: 2 }, { x: 24, y: 36, r: 0.7, vx: 5, vy: -13, every: 4.2, after: 3 }],
  fires: [{ x: 68, y: 0, w: 1.2 }],
  ships: [{ x: 78, y: 0, climb: 4.4, top: TOP - 0.2 }],
};
