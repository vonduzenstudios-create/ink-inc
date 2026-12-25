import { box, thornsOn } from '../shapes.js';
import { HULL } from './kit.js';

const wall = (...sides) => ({ color: HULL, superglue: true, permanent: true, points: box(...sides) });

/** A space station in which every room has its own idea of down. */
export const whichWayIsUp = {
  id: 'which-way-is-up',
  name: 'Which Way Is Up?',
  hint: ['Every room on this station has its own idea of down. The arrows show where you will fall, and so will your ink.', 'Draw a bridge over the hole in the ceiling of the pink room. In the big room downstairs you hardly weigh a thing: glide over to the key.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 1.6, y: -11 },
  ink: { black: 60 },
  par: 19,
  brushes: ['pen'],
  time: 90,
  gravity: 0.6,
  theme: {
    name: 'space', bare: true, shooting: 0,
    rooms: [{ x: 0, y: 0, w: 14, h: 7 }, { x: 15, y: 0, w: 14, h: 14 }, { x: 17.8, y: 14, w: 8.4, h: 6 }, { x: 30, y: 2, w: 14, h: 12 }, { x: 14, y: -11, w: 20, h: 10 }, { x: 0, y: -11, w: 13, h: 6 }],
    windows: [{ x: 7, y: 4 }, { x: 22, y: 7, r: 1.6 }, { x: 37, y: 8, r: 2 }, { x: 24, y: -5, r: 1.4 }, { x: 4.5, y: -8 }],
  },
  bounds: { left: -2, right: 46, bottom: -13, top: 22 },
  zones: [
    { x: 14.5, y: -0.5, w: 15, h: 21, way: 'up', pull: 0.6 },
    { x: 29.5, y: 8, w: 15, h: 6.5, way: 'right', pull: 0.6 },
    { x: 29.5, y: -1, w: 15, h: 9, way: 'left', pull: 0.6 },
    { x: 13.5, y: -11.5, w: 21, h: 10.5, way: 'down', pull: 0.06 },
  ],
  solids: [
    wall(-10, -5, 14, 0), wall(14, -1, 30, 0), wall(-10, 7, 14, 27), wall(-10, 0, 0, 7), wall(14, 3, 15, 27),
    wall(15, 14, 17.8, 27), wall(17.8, 20, 26.2, 27), wall(26.2, 14, 30, 27), wall(29, 0, 30, 10.6),
    wall(30, 14, 54, 27), wall(44, 2, 54, 14), wall(33, -1, 54, 2),
    wall(34, -21, 54, -1), wall(-10, -21, 34, -11), wall(13, -8, 14, -5), wall(-10, -11, 0, -5),
  ],
  thorns: [thornsOn(17, 29.4, -11, 1.1)],
  bookmarks: [{ x: 32.4, y: -11 }],
  keys: [{ x: 23.5, y: -3.4, lock: 'red' }],
  gates: [{ x: 7, y: -11, h: 6, lock: 'red' }],
};
