import { GRASS, STONE } from '../art/palette.js';
import { clouds, thornsBetween } from './parts.js';

const EDGE = 13; // the start is on a ledge that ends here, and the drop is on its left
const ROOF = { left: 11, bottom: 4.6, top: 9 };
const FLOOR = -7;
const SKY = 28;

/** The way on is up, but a rock hangs over the start. So it goes out over the drop, up past the rock's edge, and back. */
export const cliffhanger = {
  id: 'cliffhanger',
  name: 'Cliffhanger',
  hint: 'The door is right above you, on top of that rock. Get around it, out over the drop. Every step needs glue, and the longer you stand there, the more.',
  spawn: { x: 18.5, y: 0.85 },
  exit: { x: 17.5, y: ROOF.top },
  ink: { black: 60, glue: 120 },
  par: 68,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -1, right: 23, bottom: FLOOR - 1, top: 16 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: 30, y: -14 },
        { x: 30, y: 0 },
        { x: EDGE, y: 0 },
        { x: EDGE, y: FLOOR },
        { x: 0, y: FLOOR },
        { x: 0, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    {
      color: STONE,
      points: [
        { x: 22, y: 0 },
        { x: 30, y: 0 },
        { x: 30, y: SKY },
        { x: 22, y: SKY },
        { x: 22, y: ROOF.top },
        { x: ROOF.left, y: ROOF.top },
        { x: ROOF.left, y: ROOF.bottom },
        { x: 22, y: ROOF.bottom },
      ],
    },
  ],
  thorns: [thornsBetween(0, EDGE, FLOOR)],
  clouds: clouds([3.4, 10.4, 1.1], [8.6, 13, 1.2], [18, 13.2, 1]),
};
