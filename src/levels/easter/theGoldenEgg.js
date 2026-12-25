import { STONE } from '../../art/palette.js';
import { bed } from '../land.js';
import { clouds } from '../parts.js';
import { SPRING, egg, hollow, layer, meadow, pit, shape, slot, stuck, sunk, vat } from './garden.js';

const HEDGE = 0x3f9360;
const YELLOW = [8.5, 13.5];
const BLUE = [15.3, 20.3];
const BASKET = 22.6;
const CLIFF = { left: 28, right: 52, y: 8, ceiling: 4.4, wall: 1.6 };
const HOLES = { down: 35, in: 33.5, on: 46.5, out: 55 };
const FIRE = 61;
const PILLAR = { x: 67.4, w: 1.6, h: 5.2 };
const TOWER = { left: 70.8, right: 74.4, low: 2.5, top: PILLAR.h };

/** All of the hunt on one big page: dye, a flower, a warren, and a golden egg on a castle that stands on chocolate. */
export const theGoldenEgg = {
  id: 'the-golden-egg',
  name: 'The Golden Egg',
  hint: ['Somewhere behind the hill stands a castle with a golden egg on it. The other eggs are on the way.', 'Roll the white egg through both dyes, and let a flower lift you up the cliff. The rabbit holes lead through the hill. At the castle, a fine line carries the fire to the stove under the chocolate.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 80, y: 0 },
  ink: { black: 110, watercolor: 20 },
  par: 36,
  brushes: ['pen', 'marker', 'fineTip'],
  time: 180,
  bounds: { left: -2, right: 85, bottom: -3, top: 16 },
  theme: { ...SPRING, trees: [{ x: 7.4, y: 0, size: 1.3 }, { x: 31.8, y: CLIFF.y, size: 1.2 }, { x: 46, y: CLIFF.y, size: 1.6 }, { x: 63.8, y: 0, size: 1.2 }, { x: 77, y: 0, size: 1.5 }], burrows: [{ x: CLIFF.left + CLIFF.wall, y: 0, w: CLIFF.right - CLIFF.left - 2 * CLIFF.wall, h: CLIFF.ceiling }] },
  solids: [
    meadow([[-1, 1], [0.6, 0], ...hollow(...YELLOW), ...hollow(...BLUE), ...slot(BASKET), ...pit(HOLES.in, 0), ...pit(HOLES.on, 0), ...pit(HOLES.out, 0), [83, 0], [84, 0.9]], { sky: 28 }),
    stuck(2.4, 4.6, 6.2, 5.2),
    stuck(24.2, 2.8, 25.5, 3.4), // the way up if the flower has already grown
    layer(CLIFF.left, CLIFF.right, CLIFF.y, CLIFF.ceiling, [HOLES.down]),
    stuck(CLIFF.left, 0, CLIFF.left + CLIFF.wall, CLIFF.ceiling),
    stuck(CLIFF.right - CLIFF.wall, 0, CLIFF.right, CLIFF.ceiling),
    stuck(40, CLIFF.y, 42, 28, { color: HEDGE }),
    // The tower with its battlements.
    shape([[TOWER.left, TOWER.low], [TOWER.right, TOWER.low], [TOWER.right, TOWER.top + 1.8], [TOWER.right - 0.7, TOWER.top + 1.8], [TOWER.right - 0.7, TOWER.top + 1.1], [TOWER.right - 1.4, TOWER.top + 1.1], [TOWER.right - 1.4, TOWER.top + 1.8], [TOWER.right - 2.1, TOWER.top + 1.8], [TOWER.right - 2.1, TOWER.top], [TOWER.left, TOWER.top]]),
  ],
  apples: [egg(5.6, 0)],
  baskets: [sunk(BASKET, 'green')],
  vats: [vat(...YELLOW, 'yellow'), vat(...BLUE, 'blue')],
  flowers: [{ x: 26.85, y: 0, h: 5.8, needs: 2.4 }],
  burrows: [{ a: { x: HOLES.down, y: CLIFF.y, way: -1 }, b: { x: HOLES.in, y: 0, way: 1 } }, { a: { x: HOLES.on, y: 0, way: -1 }, b: { x: HOLES.out, y: 0, way: 1 } }],
  thorns: [bed(37.2, 40.6, 0, 0.7)],
  fires: [{ x: FIRE, y: 0, w: 1.4 }, { x: PILLAR.x, y: 0, w: 2.8, out: true }],
  blocks: [
    { x: PILLAR.x, y: PILLAR.h / 2, w: PILLAR.w, h: PILLAR.h, choco: true },
    { x: 68.9, y: PILLAR.h + 0.2, w: 4.4, h: 0.4, density: 85, friction: 1, color: STONE },
  ],
  boulders: [{ x: 67.9, y: PILLAR.h + 0.4 + 1.31, r: 1.3, egg: true, color: 0xf6c21c }],
  eggs: [{ x: 5, y: 5.62 }, { x: 38.5, y: CLIFF.y + 0.42 }, { x: 38.9, y: 2.8 }, { inside: 0, y: 0.7, color: 0xf6c21c }],
  bookmarks: [{ x: 30, y: CLIFF.y }, { x: 57.5, y: 0 }],
  clouds: clouds([12, 9.6, 1.3], [24, 12.4, 1.1], [47, 12.6, 1.3], [62, 10.4, 1.2], [79, 9, 1.3]),
};
