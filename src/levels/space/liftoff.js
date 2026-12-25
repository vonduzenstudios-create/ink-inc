import { STONE } from '../../art/palette.js';
import { yard } from '../shapes.js';
import { rock } from './kit.js';

const SKY = 78;

/** A fuse lights the rocket ship, and whoever is in it steers between the asteroids with their own weight. */
export const liftoff = {
  id: 'liftoff',
  name: 'Liftoff',
  hint: ['Ten, nine, eight... Somebody has to light that rocket. Fire runs along a rope, and you should be on board by then.', 'Tie a rope from the fire to the bottom of the ship and get in. It has no wheel: stand on the left or right side of the cabin, and it drifts that way.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 2.4, y: 70.2 },
  ink: { black: 20 },
  par: 4,
  brushes: ['fineTip'],
  time: 90,
  theme: { name: 'space', sky: { low: 0xbfe3f7, high: 0x6a68b8 }, far: [{ x: 21, y: 66, r: 5, kind: 'moon' }, { x: 3, y: 44, r: 2, kind: 'ringed' }] },
  bounds: { left: -2, right: 28, bottom: -3, top: SKY },
  solids: [
    { ...yard([[-2, 0], [28, 0]], SKY + 12), permanent: true },
    rock(4.5, 17, 4.4),
    rock(22.5, 30, 4.8, 1),
    rock(4, 41, 4.6, 2),
    rock(14, 53.5, 3.2, 3),
    { color: STONE, superglue: true, points: [{ x: -2, y: 69 }, { x: 8.8, y: 69 }, { x: 10, y: 70.2 }, { x: -2, y: 70.2 }] },
  ],
  fires: [{ x: 9.4, y: 0, w: 1.2 }],
  ships: [{ x: 15, y: 0, climb: 4.4, top: 70 }],
};
