import { STONE } from '../../art/palette.js';
import { box } from '../shapes.js';
import { LILAC, MINT, MOON, RUST, world } from './kit.js';

const HOME = world(0, 0, 5, MINT);
const STEP = world(15, 2.5, 3, RUST);
const TINY = world(17, -11, 2, MOON);
const FAR = world(35.5, -1, 6, LILAC);
const { x: X } = FAR.planet;
const TOP = 5.3;

/** Worlds so small that a walk around one takes five seconds. Lines between two of them hold, because each end falls to its own. */
export const smallWorld = {
  id: 'small-world',
  name: 'Small World',
  hint: ['Down is wherever your feet are. Walk right around this little world, and jump to the next when it is overhead.', 'The key is on the tiny moon under the orange world. The purple one is too far to jump, but a line can rest on two worlds at once.'],
  spawn: { x: 0, y: 5.85 },
  exit: { x: X + 0.6, y: TOP },
  ink: { black: 70 },
  par: 20,
  brushes: ['marker', 'pen'],
  time: 90,
  theme: { name: 'space', far: [{ x: 27, y: 14, r: 3.4, kind: 'ringed' }, { x: 3, y: -13, r: 2.4, kind: 'sun' }] },
  bounds: { left: -11, right: 51, bottom: -18, top: 19 },
  planets: [HOME.planet, STEP.planet, TINY.planet, FAR.planet],
  solids: [
    HOME.solid, STEP.solid, TINY.solid, FAR.solid,
    { color: LILAC, superglue: true, permanent: true, points: [{ x: X - 5, y: 2.1 }, { x: X + 5, y: 2.1 }, { x: X + 3.2, y: TOP }, { x: X - 3.2, y: TOP }] },
    { color: STONE, superglue: true, permanent: true, points: box(X + 2.2, TOP, X + 2.8, TOP + 3.4) },
    { color: STONE, superglue: true, permanent: true, points: box(X - 2.6, TOP + 2.8, X + 2.2, TOP + 3.4) },
  ],
  balls: [{ x: -5.9, y: 0, r: 0.9, kind: 'beach' }, { x: X + 6.9, y: -1, r: 0.9, kind: 'beach' }],
  keys: [{ x: 17, y: -14.2, lock: 'red' }],
  gates: [{ x: X - 1.9, y: TOP, h: 2.8, lock: 'red' }],
};
