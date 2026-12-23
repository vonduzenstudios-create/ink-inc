import { STONE } from '../art/palette.js';
import { seamed } from '../core/clip.js';
import { box, clouds, yard } from './shapes.js';

const HILL = { left: 8, right: 31 };
const SKY = 20;
// Caves from left to right. The straight way through the rock takes far more fluid.
const CAVES = [
  { left: 10.5, right: 14.5, floor: 0, top: 4 },
  { left: 15.8, right: 21.4, floor: 2, top: 5.6 },
  { left: 22.7, right: 28.5, floor: 0.6, top: 5 },
];
// Holes run the other way round than the outline.
const RINGS = [box(HILL.left, 0, HILL.right, SKY), ...CAVES.map(({ left, right, floor, top }) => box(left, floor, right, top).reverse())];

/** A hill as high as the page, hollow in places. Going from cave to cave takes the least fluid. */
export const crawlSpace = {
  id: 'crawl-space',
  name: 'Crawl Space',
  hint: ['One stroke of correction fluid is just high enough to crouch through. Good thing the hill has caves.', 'Dig along the ground into the first cave, up into the middle one, down into the last one and out. Hold Down to crawl, and widen it where you get stuck.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: HILL.right + 5, y: 0 },
  ink: { black: 36, whiteout: 16 },
  par: 24,
  brushes: ['pen'],
  time: 120,
  bounds: { left: -2, right: HILL.right + 10, bottom: -2, top: 10 },
  solids: [
    yard([[-1, 0], [HILL.right + 9, 0]], SKY),
    {
      color: STONE,
      superglue: true,
      rings: RINGS,
      points: seamed(RINGS),
    },
  ],
  clouds: clouds([[4, 7, 1.2], [36, 7.4, 1.2]]),
};
