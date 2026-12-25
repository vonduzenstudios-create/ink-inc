import { clouds } from '../parts.js';
import { egg, hollow, meadow, slot, sunk, vat, withTrees } from './garden.js';

const BLUE = [14, 19];
const YELLOW = [26, 31];
const AT = { blue: 22.4, green: 34.4, yellow: 38.2 };

/** Three white eggs, two vats of dye and three baskets. What goes through both vats comes out green. */
export const trueColors = {
  id: 'true-colors',
  name: 'True Colors',
  hint: ['The eggs take on the color of the dye they roll through, and dyes mix. Each basket shows which color it wants.', 'First a blue one, then a green one that rolls through both dyes. For the yellow one, draw a line over the blue dye. A full basket is no obstacle.'],
  spawn: { x: 9.2, y: 0.85 },
  exit: { x: 44, y: 0 },
  ink: { black: 40 },
  par: 12,
  brushes: ['pen'],
  time: 130,
  bounds: { left: -2, right: 48.5, bottom: -2.6, top: 12.5 },
  theme: withTrees([12.4, 0, 1.3], [24.4, 0, 1.2], [41.4, 0, 1.6]),
  solids: [
    meadow([[-1, 6.1], [0.4, 5.2], [3.2, 5.2], [3.2, 3.4], [4.3, 2.6], [7, 2.6], [7, 0.8], [8.3, 0], ...hollow(...BLUE), ...slot(AT.blue), ...hollow(...YELLOW), ...slot(AT.green), ...slot(AT.yellow), [46.4, 0], [47.5, 0.9]], { sky: 22 }),
  ],
  apples: [egg(11.4, 0), egg(5.6, 2.6), egg(1.9, 5.2)],
  baskets: [sunk(AT.blue, 'blue'), sunk(AT.green, 'green'), sunk(AT.yellow, 'yellow')],
  vats: [vat(...BLUE, 'blue'), vat(...YELLOW, 'yellow')],
  clouds: clouds([11, 8.6, 1.2], [26, 10, 1.1], [40, 8.4, 1.3]),
};
