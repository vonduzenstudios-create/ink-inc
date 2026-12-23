import { GRASS, STONE } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const NEAR = 8;
const FAR = 19;
const TOP = 4.6;
const FLOOR = -6;
const SKY = 22;

/** Two coffee stains leave one narrow way through, and it slopes up. A single long line has to go between them. */
export const threadTheNeedle = {
  id: 'thread-the-needle',
  name: 'Thread the Needle',
  hint: 'Coffee washes ink away, but it leaves a gap. You can walk through the stains, only your drawings can’t.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5, y: TOP },
  ink: { black: 174 },
  par: 58,
  brushes: ['pen', 'marker'],
  time: 45,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: FAR, y: -13 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      points: [
        { x: FAR, y: -13 },
        { x: FAR + 17, y: -13 },
        { x: FAR + 17, y: SKY },
        { x: FAR + 9, y: SKY },
        { x: FAR + 9, y: TOP },
        { x: FAR, y: TOP },
      ],
    },
  ],
  stains: [
    { x: 9.2, y: 3.6, w: 4.4, h: 7.5 },
    { x: 13.6, y: FLOOR, w: 4.6, h: 7.9 },
  ],
  thorns: [thornsBetween(NEAR, FAR, FLOOR)],
  clouds: clouds([3.4, 7.2, 1.1], [17.4, 9.8, 1.2], [24, 10.4, 1]),
};
