import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const PIT = -2;
const SHELF = 8.5; // much higher than a jump
const SKY = 26;

/**
 * A page to try out folding, opened with ?fold. It isn't one of the real levels. Three places in a
 * row that can't be reached without it: over a wide gap, up a cliff, and over to an island. There is one
 * paper clip, so each fold has to be opened again before the next, which carries the player along.
 */
export const foldedPage = {
  id: 'folded-page',
  name: 'Fold the page',
  hint: 'Take hold of a far place and drag it over to you. Walk across, then click anywhere to open the page again. It folds up and down as well.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 52.5, y: SHELF + 1.5 },
  ink: { black: 12, watercolor: 15, fold: 1 },
  par: 10,
  holds: { left: 'fold', right: 'pen' },
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: 56, bottom: -3.5, top: 18 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: 62, y: -9 },
        { x: 62, y: SKY },
        { x: 55, y: SKY },
        { x: 55, y: PIT },
        { x: 37, y: PIT },
        { x: 37, y: SHELF },
        { x: 30, y: SHELF },
        { x: 30, y: 0 },
        { x: 21, y: 0 },
        { x: 21, y: PIT },
        { x: 7, y: PIT },
        { x: 7, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: 50, y: SHELF + 0.5 },
        { x: 55, y: SHELF + 0.5 },
        { x: 55, y: SHELF + 1.5 },
        { x: 50, y: SHELF + 1.5 },
      ],
    },
  ],
  crates: [
    { x: 4.6, y: 0.5, size: 1, color: WOOD },
    { x: 24.5, y: 0.6, size: 1.2, color: WOOD },
  ],
  thorns: [
    { points: [{ x: 7.1, y: PIT }, { x: 20.9, y: PIT }], height: 0.9 },
    { points: [{ x: 37.1, y: PIT }, { x: 54.9, y: PIT }], height: 0.9 },
  ],
  clouds: [
    { x: 3, y: 9, scale: 1.1 },
    { x: 13.5, y: 6.5, scale: 1.3 },
    { x: 24, y: 11.5, scale: 1 },
    { x: 34, y: 14, scale: 1.2 },
    { x: 44, y: 11.5, scale: 1.4 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
