import { CLOUD, GRASS, STONE } from '../art/palette.js';

const PIT = -2;
const SHELF = 5.4;

/**
 * Level 2. The shelf is too high to jump to, and coffee keeps ink out of the way there, so no
 * crate or ramp can help. A hollow shape dropped on the raised end of the seesaw is too light to throw
 * the player there, so it has to be filled.
 */
export const heavyThoughts = {
  id: 'heavy-thoughts',
  name: 'Heavy Thoughts',
  hint: 'Right click the paint bucket above, then hold the right mouse button inside a closed shape to fill it with ink. A heavy weight dropped from high up launches you. Coffee washes ink away.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 20.5, y: SHELF },
  ink: { black: 156 },
  par: 52,
  brushes: ['pen'],
  time: 45,
  bounds: { left: -2, right: 26, bottom: -2.5, top: 17 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: 32, y: -9 },
        { x: 32, y: 24 },
        { x: 25, y: 24 },
        { x: 25, y: PIT },
        { x: 12, y: PIT },
        { x: 12, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 24 },
        { x: -8, y: 24 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: 15, y: SHELF - 0.8 },
        { x: 25, y: SHELF - 0.8 },
        { x: 25, y: SHELF },
        { x: 15, y: SHELF },
      ],
    },
  ],
  seesaws: [{ x: 8, y: 0, height: 1.1, left: 2, right: 3.4 }],
  stains: [{ x: 9, y: -0.6, w: 5.4, h: 10 }],
  thorns: [{ points: [{ x: 12.1, y: PIT }, { x: 24.9, y: PIT }], height: 1 }],
  clouds: [
    { x: 3.5, y: 7.4, scale: 1.1 },
    { x: 12.5, y: 12.5, scale: 1.3 },
    { x: 22, y: 13.5, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
