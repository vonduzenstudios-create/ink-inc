import { CLOUD, GRASS, STONE } from '../art/palette.js';

const DISH = { x: 13.5, half: 1.6, deep: 0.25 };
const NEAR = 18.5;
const SLOT = { right: 22.6, floor: -3.1 };
const SHELF = -0.5; // the thorny ground behind the slot
const FAR = 26.8;
const ROCK = 1.55;

/** Introduces tipping the page. The rock lies in a dish until the page is tipped, and then rolls into the slot. */
export const marbleTray = {
  id: 'marble-tray',
  name: 'Marble Tray',
  hint: ['Hold Q or E to tip the page. That rock looks round.', 'Hold E until the rock rolls into the hole. It makes a good stepping stone.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 9 },
  par: 4,
  brushes: ['pen'],
  time: 60,
  tilt: true,
  bounds: { left: -2, right: FAR + 11, bottom: SLOT.floor - 1.5, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -11 },
        { x: FAR + 18, y: -11 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: SHELF },
        { x: SLOT.right, y: SHELF },
        { x: SLOT.right, y: SLOT.floor },
        { x: NEAR, y: SLOT.floor },
        { x: NEAR, y: 0 },
        { x: DISH.x + DISH.half, y: 0 },
        { x: DISH.x, y: -DISH.deep },
        { x: DISH.x - DISH.half, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
  ],
  boulders: [{ x: DISH.x, y: ROCK - 0.2, r: ROCK, color: STONE }],
  thorns: [{ points: [{ x: SLOT.right + 0.1, y: SHELF }, { x: FAR - 0.1, y: SHELF }], height: 0.8 }],
  clouds: [
    { x: 4, y: 7, scale: 1.2 },
    { x: 14, y: 7.6, scale: 1.3 },
    { x: 25, y: 6.8, scale: 1.1 },
    { x: 35, y: 7.4, scale: 1 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
