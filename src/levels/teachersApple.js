import { CLOUD, GRASS, STONE } from '../art/palette.js';

const HOLE = { left: 10, right: 13.2, bottom: -2.6 };
const DIP = { left: 14.4, right: 18.8, bottom: -1.2 }; // the basket stands in here, up to its rim
const POST = { x: 17.6, bottom: 2.6, top: 9.2 };
const PIT = { left: 19.8, right: 23.6, bottom: -2.4 }; // with coffee in it

/**
 * The door stays locked until the apple is in the basket, and the hole is too deep to push it out. A
 * rope from the apple over the top of the post, with something heavy on its other end, lifts it out. It
 * swings in under the tip of the post, right over the basket. The weight falls into coffee, which
 * dissolves it, and that lets the apple drop.
 */
export const teachersApple = {
  id: 'teachers-apple',
  name: "Teacher's Apple",
  hint: ['The apple belongs in the basket. What goes up when something heavy comes down?', 'Draw a rope with the fine tip (3) from the apple, over the purple post and down. Draw a big circle on its end and fill it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 28, y: 0 },
  ink: { black: 135 },
  par: 45,
  brushes: ['fineTip', 'pen'],
  time: 180,
  bounds: { left: -2, right: 33, bottom: -5, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -12 },
        { x: 39, y: -12 },
        { x: 39, y: 20 },
        { x: 32, y: 20 },
        { x: 32, y: 0 },
        { x: PIT.right, y: 0 },
        { x: PIT.right, y: PIT.bottom },
        { x: PIT.left, y: PIT.bottom },
        { x: PIT.left, y: 0 },
        { x: DIP.right, y: 0 },
        { x: DIP.right, y: DIP.bottom },
        { x: DIP.left, y: DIP.bottom },
        { x: DIP.left, y: 0 },
        { x: HOLE.right + 0.6, y: 0 },
        { x: HOLE.right, y: -0.9 },
        { x: HOLE.right, y: HOLE.bottom },
        { x: HOLE.left, y: HOLE.bottom },
        { x: HOLE.left, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 20 },
        { x: -8, y: 20 },
      ],
    },
    {
      color: STONE,
      superglue: true,
      points: [
        { x: POST.x, y: POST.bottom },
        { x: POST.x + 0.8, y: POST.bottom },
        { x: POST.x + 0.8, y: POST.top + 0.8 },
        { x: POST.x - 1.6, y: POST.top + 0.8 },
        { x: POST.x - 1.6, y: POST.top },
        { x: POST.x, y: POST.top },
      ],
    },
  ],
  stains: [{ x: PIT.left, y: PIT.bottom, w: PIT.right - PIT.left, h: 0.9 }],
  apples: [{ x: 11.3, y: HOLE.bottom + 0.6, r: 0.6 }],
  basket: { x: 16.2, y: DIP.bottom, w: 3.2, h: 1.1 },
  clouds: [
    { x: 4, y: 7.2, scale: 1.2 },
    { x: 10.5, y: 9.6, scale: 1.3 },
    { x: 24, y: 7.8, scale: 1.1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
