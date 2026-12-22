import { CLOUD, GRASS, STONE } from '../art/palette.js';

const PIT = { left: 7, right: 11.5, floor: -3 };
const SHELF = 5.6;
const DROP = { left: 17, right: 28, floor: -3 };
const BEAM = 11.6;

/**
 * Introduces the fine tip, first as a trampoline and then as a rope. A tight line over the pit
 * throws the player up to the shelf. From there the next gap is too wide to jump, but there is a
 * beam above it to swing from.
 */
export const recess = {
  id: 'recess',
  name: 'Recess',
  hint: 'A gift from the art teacher: the fine tip. Drawn straight from edge to edge it is a trampoline, so hold jump to bounce high. Let it dangle from something and it is a rope.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: DROP.right + 5, y: SHELF },
  ink: { black: 24 },
  par: 8,
  brushes: ['fineTip', 'pen'],
  time: 75,
  bounds: { left: -2, right: DROP.right + 10, bottom: PIT.floor - 1, top: 14 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -10 },
        { x: DROP.right + 17, y: -10 },
        { x: DROP.right + 17, y: 24 },
        { x: DROP.right + 9, y: 24 },
        { x: DROP.right + 9, y: SHELF },
        { x: DROP.right, y: SHELF },
        { x: DROP.right, y: DROP.floor },
        { x: DROP.left, y: DROP.floor },
        { x: DROP.left, y: SHELF },
        { x: PIT.right, y: SHELF },
        { x: PIT.right, y: PIT.floor },
        { x: PIT.left, y: PIT.floor },
        { x: PIT.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 24 },
        { x: -8, y: 24 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: 21, y: BEAM },
        { x: 24, y: BEAM },
        { x: 24, y: 24 },
        { x: 21, y: 24 },
      ],
    },
  ],
  thorns: [
    { points: [{ x: PIT.left + 0.1, y: PIT.floor }, { x: PIT.right - 0.1, y: PIT.floor }], height: 1 },
    { points: [{ x: DROP.left + 0.1, y: DROP.floor }, { x: DROP.right - 0.1, y: DROP.floor }], height: 1 },
  ],
  clouds: [
    { x: 4, y: 7.6, scale: 1.2 },
    { x: 14.5, y: 11, scale: 1.3 },
    { x: 31.5, y: 11, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
