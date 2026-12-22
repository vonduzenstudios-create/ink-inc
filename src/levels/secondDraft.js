import { CLOUD, GRASS, STONE } from '../art/palette.js';

const WALL = { left: 7, right: 7.7 };
const NEAR = 15;
const FAR = 24.5;
const FLOOR = -6;
const SKY = 20;
const SLAB = { left: NEAR - 0.8, right: FAR + 0.8, y: 5, h: 0.6 };
const CEILING = 7.3;
const hanger = (x) => [
  { x: x + 0.7, y: SLAB.y + SLAB.h },
  { x: x + 0.7, y: CEILING },
  { x, y: CEILING },
  { x, y: SLAB.y + SLAB.h },
];

/**
 * Introduces correction fluid. A wall is in the way, and it goes when it is brushed over. Then the
 * gap is too wide for the ink, but a slab hangs over it. Rub out what holds it, and it is a bridge.
 */
export const secondDraft = {
  id: 'second-draft',
  name: 'Second Draft',
  hint: 'A gift from the art teacher: correction fluid. Brush it over walls to erase them. Whatever they held up falls, so mind your head.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 18, whiteout: 24 },
  par: 14,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - 1, top: 11 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: FAR + 17, y: -13 },
        { x: FAR + 17, y: SKY },
        { x: FAR + 9, y: SKY },
        { x: FAR + 9, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    { color: STONE, points: [{ x: WALL.left, y: 0 }, { x: WALL.right, y: 0 }, { x: WALL.right, y: SKY }, { x: WALL.left, y: SKY }] },
    {
      // The slab with its two hangers and the ceiling they hang from, as one piece.
      color: STONE,
      points: [
        { x: SLAB.left, y: SLAB.y },
        { x: SLAB.right, y: SLAB.y },
        { x: SLAB.right, y: SLAB.y + SLAB.h },
        ...hanger(FAR - 1.4),
        ...hanger(NEAR + 0.7),
        { x: SLAB.left, y: SLAB.y + SLAB.h },
      ],
    },
    { color: STONE, points: [{ x: SLAB.left, y: CEILING }, { x: SLAB.right, y: CEILING }, { x: SLAB.right, y: SKY }, { x: SLAB.left, y: SKY }] },
  ],
  thorns: [{ points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 }],
  clouds: [
    { x: 3, y: 6.6, scale: 1.1 },
    { x: 11.3, y: 7.6, scale: 0.9 },
    { x: 29, y: 6.8, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
