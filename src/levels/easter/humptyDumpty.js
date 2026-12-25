import { STONE } from '../../art/palette.js';
import { bed } from '../land.js';
import { clouds } from '../parts.js';
import { meadow, shape, stuck, withTrees } from './garden.js';

const BRICK = 0xd0705c;
const WALL = { left: 9, right: 11.4, top: 5 };
const PILLAR = { x: 27.5, low: 2.2, top: 5.4 };
const HILL = { left: 17, right: 25.2, high: 11.8, low: 6.8 };
const WELL = { left: 35, right: 41, floor: -2.7 };
const HUMPTY = 1;

/** Three giant eggs sit on high places, and each has a small one inside. All the king's horses would only be in the way. */
export const humptyDumpty = {
  id: 'humpty-dumpty',
  name: 'Humpty Dumpty',
  hint: ['There is an egg inside each of the giant eggs. They crack if they fall far enough, or if something heavy hits them.', 'Erase the wall under the first one, the red post that holds back the rock, and the neck of the stone over the well. Then stay out of the way.'],
  spawn: { x: 2, y: 0.85 },
  exit: { x: 47, y: 0 },
  ink: { whiteout: 56 },
  par: 20,
  brushes: [],
  time: 90,
  bounds: { left: -2, right: 51.5, bottom: -4, top: 15.5 },
  theme: withTrees([5.4, 0, 1.4], [14.6, 0, 1.6], [44, 0, 1.4]),
  permanent: [{ x: -2, y: -6, w: 56, h: 6 }],
  solids: [
    meadow([[-1, 0], [WELL.left - 1, 0], [WELL.left, -0.5], [WELL.left, WELL.floor], [WELL.right, WELL.floor], [WELL.right, -0.5], [WELL.right + 1, 0], [50.5, 0]], { sky: 26 }),
    { color: BRICK, points: [[WALL.left, 0], [WALL.right, 0], [WALL.right, WALL.top], [WALL.left, WALL.top]].map(([x, y]) => ({ x, y })) },
    shape([[HILL.left, HILL.high - 1], [HILL.right, HILL.low - 1], [HILL.right, HILL.low], [HILL.left + 3, HILL.high - 0.7], [HILL.left, HILL.high - 0.5]], { permanent: true }),
    stuck(HILL.left + 3.1, HILL.high - 0.9, HILL.left + 3.6, HILL.high + 0.9, { color: BRICK }),
    // A dish that keeps the second one from rolling off by itself.
    shape([[PILLAR.x - 0.5, PILLAR.low], [PILLAR.x + 0.5, PILLAR.low], [PILLAR.x + 0.5, PILLAR.top - 0.6], [PILLAR.x + 1.3, PILLAR.top], [PILLAR.x + 0.8, PILLAR.top], [PILLAR.x + 0.4, PILLAR.top - 0.25], [PILLAR.x - 0.4, PILLAR.top - 0.25], [PILLAR.x - 0.8, PILLAR.top], [PILLAR.x - 1.3, PILLAR.top], [PILLAR.x - 0.5, PILLAR.top - 0.6]], { permanent: true }),
    stuck(WELL.left - 1, 8.4, WELL.right + 1, 9.4, { permanent: true }),
    { color: STONE, points: [[36.7, 4.6], [39.3, 4.6], [39.3, 7], [38.4, 7.4], [38.4, 8.4], [37.6, 8.4], [37.6, 7.4], [36.7, 7]].map(([x, y]) => ({ x, y })) },
  ],
  boulders: [
    { x: 10.2, y: WALL.top + HUMPTY + 0.01, r: HUMPTY, egg: true, color: 0x6db6ea, density: 18 },
    { x: PILLAR.x, y: PILLAR.top + HUMPTY - 0.2, r: HUMPTY, egg: true, color: 0xf2b632, density: 18 },
    { x: 38, y: WELL.floor + HUMPTY + 0.01, r: HUMPTY, egg: true, color: 0xb06fd8, density: 18 },
    { x: 19.1, y: HILL.high + 0.4, r: 0.85, color: STONE, density: 110 },
  ],
  eggs: [{ inside: 0, y: 0.6 }, { inside: 1, y: 0.6 }, { inside: 2, y: 1 }],
  thorns: [bed(29.6, 32.4, 0, 0.6)],
  clouds: clouds([5, 9.6, 1.2], [31, 11.4, 1.1], [46, 9, 1.3]),
};
