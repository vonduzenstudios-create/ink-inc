import { CLOUD, GRASS, STONE } from '../art/palette.js';

const WALL = 16;
const TOP = 8;
const SKY = 45; // a drawn seesaw can throw the player 25 m up

/**
 * Level 4, the first open one. A bare yard and a wall far too high to jump, with no single
 * right answer. Box stairs, a wall jump off a tall box and a launch from a drawn seesaw all
 * leave about the same ink. The view goes well above the wall for launches.
 */
export const gymClass = {
  id: 'gym-class',
  name: 'Gym Class',
  hint: 'Get up the wall. Any way you like.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 19.5, y: TOP },
  ink: { black: 108 },
  par: 36,
  brushes: ['pen'],
  time: 70,
  bounds: { left: -2, right: 24, bottom: -1, top: 19 },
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
        { x: 30, y: -9 },
        { x: 30, y: SKY },
        { x: 23, y: SKY },
        { x: 23, y: TOP },
        { x: WALL, y: TOP },
      ],
    },
  ],
  clouds: [
    { x: 5.2, y: 6.8, scale: 1.2 },
    { x: 12.3, y: 8.4, scale: 1 },
    { x: 19, y: 13, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
