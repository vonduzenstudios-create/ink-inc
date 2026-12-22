import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const box = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];

/**
 * A test area, not one of the real levels. Metres; outlines run counter-clockwise.
 * Left to right: 3 m ledge, wall-jump shaft, open floor, 30° slope, wide gap with a
 * pillar, and a long hill to roll things down.
 */
export const playground = {
  id: 'playground',
  name: 'Playground',
  hint: 'A place to try things out.',
  spawn: { x: 2, y: 1 },
  ink: { black: 40, pencil: 30 },
  bounds: { left: -16, right: 58, bottom: -8, top: 16 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -20, y: -12 },
        { x: 62, y: -12 },
        { x: 62, y: 20 },
        { x: 57, y: 20 },
        { x: 57, y: -2 },
        { x: 48, y: -2 },
        { x: 30, y: 3 },
        { x: 24, y: 3 },
        { x: 24, y: -5 },
        { x: 14, y: -5 },
        { x: 14, y: 3 },
        { x: 6 + 3 / Math.tan(Math.PI / 6), y: 3 },
        { x: 6, y: 0 },
        { x: -10, y: 0 },
        { x: -10, y: 3 },
        { x: -15, y: 3 },
        { x: -15, y: 20 },
        { x: -20, y: 20 },
      ],
    },
    { color: STONE, points: box(-6.2, 2.4, 0.8, 6) },
    { color: STONE, points: box(-2.4, 2.4, 0.8, 6) },
    { color: STONE, points: box(18.4, -5, 1.2, 7.5) },
  ],
  crates: [
    { x: 4.4, y: 0.5, size: 1, color: WOOD },
    { x: 4.4, y: 1.5, size: 1, color: WOOD },
    { x: 27, y: 3.6, size: 1.2, color: WOOD },
  ],
  clouds: [
    { x: -9, y: 10.5, scale: 1.1 },
    { x: 3, y: 9, scale: 1.4 },
    { x: 15, y: 11, scale: 1 },
    { x: 27, y: 9.5, scale: 1.5 },
    { x: 41, y: 8, scale: 1.2 },
    { x: 52, y: 11, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
