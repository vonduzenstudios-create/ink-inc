import { CLOUD, GRASS, STONE } from '../art/palette.js';

const WALL = 13;
const TOP = 11;
const SKY = 32;

/**
 * Introduces helium. The wall is far too high for the little ink there is, but a big balloon
 * lifts the player, on a rope, in a basket or, for as long as they can hold their breath, inside it.
 */
export const balloonDay = {
  id: 'balloon-day',
  name: 'Balloon Day',
  hint: 'A gift from the art teacher: helium. Hold it inside a big closed shape until it floats, and hang on. Nobody can breathe in there for long.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: WALL + 5, y: TOP },
  ink: { black: 54, helium: 36 },
  par: 30,
  brushes: ['fineTip', 'pen'],
  time: 75,
  bounds: { left: -2, right: WALL + 9.5, bottom: -1, top: 25 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -9 },
        { x: WALL, y: -9 },
        { x: WALL, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      points: [
        { x: WALL, y: -9 },
        { x: WALL + 16, y: -9 },
        { x: WALL + 16, y: SKY },
        { x: WALL + 8.5, y: SKY },
        { x: WALL + 8.5, y: TOP },
        { x: WALL, y: TOP },
      ],
    },
  ],
  clouds: [
    { x: 3, y: 8, scale: 1.2 },
    { x: 9, y: 13, scale: 1 },
    { x: 17, y: 16.5, scale: 1.3 },
    { x: 5, y: 18.5, scale: 1.4 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
