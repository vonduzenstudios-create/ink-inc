import { CLOUD, GRASS, STONE } from '../art/palette.js';

const SHELF = { left: 3, right: 8, y: 6.2, thick: 0.5 };
const NEAR = 11;
const FAR = 21;
const FLOOR = -5;
const COFFEE = { x: 14.8, w: 1.8 };
const DIP = { left: 23.4, right: 27.6, bottom: -1.4 };
const BANK = 1.4; // behind the basket, high enough to stop an apple that rolls in fast
const STOP = { x: 27.6, y: 3.5, w: 0.7, h: 4 }; // stops one that flies, and leaves room to walk under
const SKY = 20;

const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/**
 * Tipping the page rolls the apple off its shelf. It needs lines to roll on, held up by glue, but
 * coffee washes away whatever is drawn in the middle, so it has to fly over that, and so does the player.
 */
export const appleCart = {
  id: 'apple-cart',
  name: 'Apple Cart',
  hint: ['The apple can roll if you tip the page. No line survives the coffee, but an apple can fly over it.', 'Glue one line from the purple shelf to the coffee, and a lower one from the coffee to the basket. Then hold E.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 34, y: BANK },
  ink: { black: 120, glue: 90 },
  par: 90,
  brushes: ['pen', 'marker'],
  time: 170,
  tilt: true,
  bounds: { left: -2, right: 39, bottom: FLOOR - 1, top: 13 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -13 },
        { x: 46, y: -13 },
        { x: 46, y: SKY },
        { x: 38, y: SKY },
        { x: 38, y: BANK },
        { x: DIP.right, y: BANK },
        { x: DIP.right, y: DIP.bottom },
        { x: DIP.left, y: DIP.bottom },
        { x: DIP.left, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: FLOOR },
        { x: NEAR, y: FLOOR },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: SKY },
        { x: -8, y: SKY },
      ],
    },
    { color: STONE, superglue: true, points: box(SHELF.left, SHELF.y - SHELF.thick, SHELF.right - SHELF.left, SHELF.thick) },
    { color: STONE, superglue: true, points: box(STOP.x, STOP.y, STOP.w, STOP.h) },
  ],
  apples: [{ x: 5, y: SHELF.y + 0.5, r: 0.5 }],
  basket: { x: 25.5, y: DIP.bottom, w: 3.6, h: 1.4 },
  stains: [{ x: COFFEE.x, y: FLOOR, w: COFFEE.w, h: 15 }],
  thorns: [
    { points: [{ x: NEAR + 0.1, y: FLOOR }, { x: FAR - 0.1, y: FLOOR }], height: 1 },
  ],
  clouds: [
    { x: 2, y: 9.6, scale: 1.2 },
    { x: 11.5, y: 10.4, scale: 1 },
    { x: 21.5, y: 9.6, scale: 1.2 },
    { x: 33, y: 8.4, scale: 1.2 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
