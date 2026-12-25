import { STONE } from '../../art/palette.js';
import { box, yard } from '../shapes.js';
import { haunted, wall } from './parts.js';

const WIDE = 13;
const REST = { right: 4.2, y: 11.5 };
const TOP = 23.5;

/** Up through a belfry by balloon, past everything that hangs around in there. */
export const batCountry = {
  id: 'bat-country',
  name: 'Bat Country',
  hint: ['The door is at the top of the belfry, and the stairs are gone. The bats fly the same way over and over, so watch them for a while first.', 'Draw a round balloon with a mast and a floor below it, stand on the floor and fill it with helium. Land on the ledge halfway up and draw another one. Jump or step aside for the bats.'],
  spawn: { x: 1.8, y: 0.85 },
  exit: { x: 11, y: TOP },
  ink: { black: 90, helium: 60 },
  par: 42,
  brushes: ['fineTip', 'pen'],
  time: 130,
  theme: haunted({
    moon: { x: 6, y: 27, r: 2.4 },
    webs: [{ x: 0, y: REST.y - 0.6, r: 1.8 }, { x: WIDE, y: TOP - 0.6, r: 2.6, way: -1 }],
    eyes: [{ x: 1.2, y: 8.4 }, { x: 11.8, y: 16.4 }, { x: 1.4, y: 20 }],
    bats: 7,
  }),
  bounds: { left: -1, right: WIDE + 1, bottom: -1, top: 37 },
  solids: [
    yard([[0, 0], [WIDE, 0]], 46),
    wall(0, REST.y - 0.6, REST.right, REST.y),
    { color: STONE, superglue: true, points: box(5.6, TOP - 0.6, WIDE, TOP) },
  ],
  spooks: [
    { kind: 'bat', x: 1, y: 5.4, path: [[12, 5.8]], speed: 2.6 },
    { kind: 'bat', x: 12, y: 9.4, path: [[8.6, 9]], speed: 2 },
    { kind: 'bat', x: 12, y: 15, path: [[1, 15.4]], speed: 2.6 },
    { kind: 'bat', x: 7.4, y: 17.6, path: [[11.6, 18.2], [9.4, 20.6]], loop: true, speed: 3 },
    { kind: 'bat', x: 8.4, y: 19.6, path: [[3.5, 19.6]], speed: 2.4 },
  ],
};
