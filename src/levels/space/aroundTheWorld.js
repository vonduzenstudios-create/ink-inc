import { STONE } from '../../art/palette.js';
import { box } from '../shapes.js';
import { MINT } from './kit.js';

const R = 12;
const FLAT = 11.2; // the top of the world is levelled there
const HOLE = { x: 2, y: 9.3, w: 2.6 };
const RAVINES = [{ at: 128, wide: 4, deep: 3 }, { at: 232, wide: 4.6, deep: 3 }];

/** The outline of the world: round, but level at the top with a hole in it, and with two ravines. Counter-clockwise from its right side. */
function outline() {
  const at = (angle, far) => ({ x: Math.sin((angle * Math.PI) / 180) * far, y: Math.cos((angle * Math.PI) / 180) * far });
  const edge = (Math.acos(FLAT / R) * 180) / Math.PI;
  const points = [];
  const cuts = RAVINES.map(({ at: a, wide, deep }) => ({ from: a - ((wide / 2 / R) * 180) / Math.PI, to: a + ((wide / 2 / R) * 180) / Math.PI, deep }));
  const steps = 150;
  for (let i = 0; i <= steps; i++) {
    const angle = edge + ((360 - 2 * edge) * i) / steps;
    if (!cuts.some(({ from, to }) => angle >= from && angle <= to)) points.push({ angle, ...at(angle, R) });
  }
  for (const { from, to, deep } of cuts) for (const [angle, far] of [[from, R], [from + 1.5, R - deep], [(from + to) / 2, R - deep - 0.2], [to - 1.5, R - deep], [to, R]]) points.push({ angle, ...at(angle, far) });
  points.sort((a, b) => a.angle - b.angle);
  const round = points.map(({ x, y }) => ({ x, y }));
  const pit = [[HOLE.x - 1.75, FLAT], [HOLE.x - 1.75, HOLE.y], [HOLE.x + 1.75, HOLE.y], [HOLE.x + 1.75, FLAT]].map(([x, y]) => ({ x, y }));
  return [...round, ...pit].reverse();
}

/** The moon fell down, and it has to go all the way around the world to get back up. */
export const aroundTheWorld = {
  id: 'around-the-world',
  name: 'Around the World',
  hint: ['The little moon fell off its stand, on the wrong side of the tower. There is another way to the top: the long one.', 'Push the moon down to the right and all the way around. Draw a bridge over each ravine before you push it across.'],
  spawn: { x: -1.6, y: FLAT + 0.85 },
  exit: { x: -1.7, y: FLAT },
  ink: { black: 60 },
  par: 22,
  brushes: ['marker'],
  time: 120,
  theme: { name: 'space', far: [{ x: -19, y: 11, r: 3, kind: 'sun' }, { x: 20, y: -12, r: 3, kind: 'ringed' }] },
  bounds: { left: -26, right: 26, bottom: -20, top: 24 },
  planets: [{ x: 0, y: 0, r: R, pull: 0.55 }],
  solids: [
    { color: MINT, superglue: true, permanent: true, points: outline() },
    { color: STONE, superglue: true, permanent: true, points: box(3.75, 9.5, 4.75, 19) },
  ],
  apples: [{ x: 9.9, y: 8.4, r: 0.95, costume: 'moonlet' }],
  basket: { ...HOLE, h: 1.7 },
};
