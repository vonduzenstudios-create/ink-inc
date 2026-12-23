import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const FIRE = 9.6;
const PILE = { x: 15.5, w: 2.4, h: 1.1, count: 3 };
const HOUSE = { left: 13.4, right: 18, y: PILE.h * PILE.count + 0.25 };
const SKY = 18;

/** Introduces fire. A pile of logs fills a doorway, and a line that is drawn from the fire to the logs burns them. */
export const kindling = {
  id: 'kindling',
  name: 'Kindling',
  hint: ['Those logs are too heavy to push, but they are made of wood. And ink burns, too.', 'Draw one long line along the ground, from the fire to the logs. The flames run along it. Then jump over the fire.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: HOUSE.right + 6, y: 0 },
  ink: { black: 36 },
  par: 16,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: HOUSE.right + 11, bottom: -2, top: 10 },
  fires: [{ x: FIRE, y: 0, w: 1.6 }],
  solids: [
    yard([[-1, 0], [HOUSE.right + 10, 0]], SKY),
    { color: STONE, superglue: true, points: box(HOUSE.left, HOUSE.y, HOUSE.right, SKY) },
  ],
  blocks: Array.from({ length: PILE.count }, (_, i) => ({
    x: PILE.x + [0, 0.1, -0.08][i], y: PILE.h * (i + 0.5) + 0.01 * (i + 1), w: PILE.w, h: PILE.h, density: 90, color: WOOD, burns: true,
  })),
  clouds: clouds([[4, 7, 1.2], [10.5, 5.6, 0.9], [23, 7, 1.2]]),
};
