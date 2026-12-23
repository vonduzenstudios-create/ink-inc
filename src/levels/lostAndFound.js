import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';
import { thornsBetween } from './parts.js';

const GATE = 7;
const PIT = { left: 21, right: 28, floor: -5 };
const WALL = 37;
const TOP = 6;

/**
 * Introduces keys. The door is right there on the left, behind a gate, and its key is at the other end of the page. The
 * way there takes a bridge and a box, and a walkway above leads straight back.
 */
export const lostAndFound = {
  id: 'lost-and-found',
  name: 'Lost and Found',
  hint: ['The door is just behind that red gate. Its key must be somewhere on this page.', 'The key is on top of the wall at the far right. Bridge the pit with two lines on top of each other, and draw a box to climb the wall.'],
  spawn: { x: 12, y: 0.85 },
  exit: { x: 2, y: 0 },
  ink: { black: 180 },
  par: 60,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: 45, bottom: PIT.floor - 1, top: 14 },
  solids: [
    yard([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [WALL, 0], [WALL, TOP], [44, TOP]], 22),
    // Over the gate, and the walkway back.
    { color: STONE, superglue: true, points: box(GATE - 0.8, 2.8, GATE + 0.8, 22) },
    { color: STONE, superglue: true, points: box(11, 5.9, 33, 6.5) },
  ],
  gates: [{ x: GATE, y: 0, h: 2.8, lock: 'red' }],
  keys: [{ x: 41, y: TOP + 1, lock: 'red' }],
  thorns: [thornsBetween(PIT.left, PIT.right, PIT.floor)],
  clouds: clouds([[4, 9.6, 1.2], [17, 11, 1.4], [29, 9.8, 1.1], [39, 11.4, 1.2]]),
};
