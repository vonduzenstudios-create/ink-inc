import { CLOUD, GRASS, STONE } from '../art/palette.js';

const HILL = 1.3;
const SLOT = { left: 21, right: 24.8, floor: -3.1 };
const SHELF = -1.2; // the thorny ground behind the slot
const FAR = 28.6;
const ROCK = 1.55;

/**
 * A boulder waits behind a post on the hill. Without the post it rolls down and drops into the slot
 * at the foot, where it makes a stepping stone.
 */
export const looseLeaf = {
  id: 'loose-leaf',
  name: 'Loose Leaf',
  hint: 'That rock would rather be somewhere else.',
  spawn: { x: 1.5, y: HILL + 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 18, whiteout: 18 },
  par: 12,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 11, bottom: SLOT.floor - 1.5, top: 12 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -11 },
        { x: FAR + 18, y: -11 },
        { x: FAR + 18, y: 18 },
        { x: FAR + 10, y: 18 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: SHELF },
        { x: SLOT.right, y: SHELF },
        { x: SLOT.right, y: SLOT.floor },
        { x: SLOT.left, y: SLOT.floor },
        { x: SLOT.left, y: 0 },
        { x: 18, y: 0 },
        { x: 11, y: 0.8 },
        { x: 6, y: HILL },
        { x: -1, y: HILL },
        { x: -1, y: 18 },
        { x: -8, y: 18 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: 10.6, y: 0.5 },
        { x: 11.2, y: 0.5 },
        { x: 11.2, y: 2.9 },
        { x: 10.6, y: 2.9 },
      ],
    },
  ],
  boulders: [{ x: 10.6 - ROCK - 0.02, y: 0.99 + ROCK, r: ROCK, color: STONE }],
  thorns: [{ points: [{ x: SLOT.right + 0.1, y: SHELF }, { x: FAR - 0.1, y: SHELF }], height: 0.8 }],
  clouds: [
    { x: 4, y: 9, scale: 1.1 },
    { x: 15, y: 8, scale: 1.4 },
    { x: 26, y: 6.6, scale: 1.2 },
    { x: 36, y: 7.8, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
