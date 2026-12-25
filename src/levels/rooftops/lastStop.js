import { APPLE, DOOR, GRASS, ICE } from '../../art/palette.js';
import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { rocket } from '../toys.js';
import { BRICK, PLASTER, SLATE, eve, mortar, present, wall, windows } from './houses.js';

const STREET = -5;
const LIP = { w: 0.7, h: 0.24 }; // next to a gap the roof is a little lower, so that a line lies level with it
const THICK = 0.8;
const RIGHT = 48;
// Three houses, each with the floor of its living room, its roof, and the flue of its chimney.
const A = { left: -1, right: 13, floor: -1, roof: 5, flue: { x: 7.8, w: 2.2 } };
const B = { left: 16.6, right: 30.5, floor: -1.6, roof: 4.2, flue: { x: 21, w: 2.2 } };
const C = { left: 34, right: RIGHT, floor: -2.6, roof: 3.6, flue: { x: 37.4, w: 2.6 } };
const GUN = mortar(28.6, B.roof + 2.8, 1, 2, { to: 2 });

const room = ({ left, right, floor, roof }) => ({ x: left, y: floor, w: right - left, h: roof - THICK - floor });
const sack = ({ flue, floor }) => ({ x: flue.x + flue.w / 2, y: floor, w: 2.6, h: 1.5, sack: true });
/** The sides of a flue below the roof. */
const flue = ({ flue: { x, w }, roof }) => [wall(x - 0.4, roof - 2, x, roof - THICK), wall(x + w, roof - 2, x + w + 0.4, roof - THICK)];
/** A piece of roof from one x to another, with a lower lip at its left or right end. */
const slab = (left, right, y, { before = false, after = false } = {}) => {
  const low = y - LIP.h;
  return {
    color: SLATE,
    superglue: true,
    points: [
      [left, y - THICK], [right, y - THICK],
      ...(after ? [[right, low], [right - LIP.w, low], [right - LIP.w, y]] : [[right, y]]),
      ...(before ? [[left + LIP.w, y], [left + LIP.w, low], [left, low]] : [[left, y]]),
    ].map(([px, py]) => ({ x: px, y: py })),
  };
};

/** The last three houses of the night. Each chimney needs something else before a present gets down it. */
export const lastStop = {
  id: 'last-stop',
  name: 'Last Stop',
  hint: ['Three houses, three presents. The dots on the tags say which sack each is for.', 'Red goes first. Water for the fire, a line over each gap, white-out for the ice, and a fuse for the last chimney.'],
  spawn: { x: 4, y: A.roof + 0.85 },
  exit: { x: 45.4, y: C.roof },
  ink: { black: 60, watercolor: 14, whiteout: 8 },
  par: 34,
  brushes: ['fineTip', 'pen'],
  time: 180,
  holiday: eve([32, 16, 2.2], [[[13, 8.2], [21, 9.2], [B.right, 11]], [[B.right, 11], [38.7, 9.6], [RIGHT, 10.4]]]),
  bounds: { left: -2, right: RIGHT + 1, bottom: STREET - 1, top: 19 },
  bookmarks: [{ x: 18.6, y: B.roof }],
  fires: [{ x: A.flue.x + A.flue.w / 2, y: A.floor + 0.02, w: 1.4 }, { x: 27.1, y: B.roof, w: 1.2 }],
  drafts: [{ x: A.flue.x, y: A.floor, w: A.flue.w, h: A.roof - A.floor, speed: 24, fire: 0, over: 5 }],
  solids: [
    { ...yard([[A.left, A.floor], [A.right, A.floor], [A.right, STREET], [B.left, STREET], [B.left, B.floor], [B.right, B.floor], [B.right, STREET], [C.left, STREET], [C.left, C.floor], [C.right, C.floor]], 28), color: BRICK },
    // The first house.
    slab(A.left, A.flue.x, A.roof, { after: true }),
    slab(A.flue.x + A.flue.w, A.right, A.roof, { before: true, after: true }),
    wall(A.right - 0.6, A.floor, A.right, A.roof - THICK),
    ...flue(A),
    // The second one, with ice on its chimney.
    slab(B.left - 0.3, B.flue.x, B.roof),
    { color: ICE, superglue: true, points: wall(B.flue.x, B.roof - 0.45, B.flue.x + B.flue.w, B.roof - 0.02).points },
    slab(B.flue.x + B.flue.w, B.right, B.roof),
    wall(B.left, B.floor, B.left + 0.6, B.roof - THICK),
    wall(B.right - 0.6, B.floor, B.right, B.roof - THICK),
    ...flue(B),
    ...GUN.solids,
    // The third one.
    { color: SLATE, superglue: true, points: [[C.left - 0.3, C.roof - THICK], [C.flue.x, C.roof - THICK], [C.flue.x, C.roof], [C.left + 0.4, C.roof + 1.2], [C.left - 0.3, C.roof + 0.6]].map(([x, y]) => ({ x, y })) },
    { color: SLATE, superglue: true, points: [[C.flue.x + C.flue.w, C.roof - THICK], [C.right, C.roof - THICK], [C.right, C.roof], [43.4, C.roof], [42.4, C.roof + 1.4], [41.8, C.roof + 1.4], [C.flue.x + C.flue.w, C.roof]].map(([x, y]) => ({ x, y })) },
    wall(C.left, C.floor, C.left + 0.6, C.roof - THICK),
    ...flue(C),
  ],
  blocks: [GUN.cracker, ...[APPLE, DOOR, 0x4f8fd8, GRASS].map((color, i) => ({ ...rocket(23.7 + i * 0.45, B.roof + 0.7, { color, bang: 1.4, h: 1.3, angle: 0.3 - i * 0.1 }), density: 70 }))],
  apples: [present(5.6, A.roof, 0, { to: 0 }), present(2, A.roof, 1, { to: 1 }), GUN.present],
  baskets: [sack(A), sack(B), sack(C)],
  rooms: [A, B, C].map(room),
  windows: windows([1, 11.4], [1.6]).concat(windows([18.6, 25.6, 28.4], [1]), windows([42.6, 45.6], [0])),
  trees: [{ x: 4, y: A.floor, h: 4.4 }, { x: 26.6, y: B.floor, h: 4 }, { x: 43.9, y: C.floor, h: 4.6 }],
  thorns: [bed(A.right, B.left, STREET), bed(B.right, C.left, STREET)],
};
