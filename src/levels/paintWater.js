import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';

const NEAR = 8;
const FAR = 20;
const WELL = { left: 11.8, right: 16.2, floor: -6.4 };
const SHELF = -1.2; // the thorny ground on both sides of the well
const CRATE = 2.8;
const REST = WELL.floor + 1.2; // the crate's bottom

/**
 * Introduces watercolor. Coffee keeps ink out of the whole gap, but not water. The light crate at the
 * bottom of the well floats, also with the player on it, so filling the well brings up a stepping stone.
 */
export const paintWater = {
  id: 'paint-water',
  name: 'Paint Water',
  hint: 'A gift from the art teacher: watercolor. It is real water: it falls, fills things up, and wood floats on it. Coffee doesn’t stop it. Don’t get wet!',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 18, watercolor: 66 },
  par: 28,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: FAR + 11, bottom: WELL.floor - 1, top: 10 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -14 },
        { x: FAR + 18, y: -14 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: 0 },
        { x: FAR, y: 0 },
        { x: FAR, y: SHELF },
        { x: WELL.right, y: SHELF },
        { x: WELL.right, y: WELL.floor },
        { x: WELL.left, y: WELL.floor },
        { x: WELL.left, y: SHELF },
        { x: NEAR, y: SHELF },
        { x: NEAR, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
    {
      // The crate rests on this, so that water gets under it from both sides.
      color: STONE,
      superglue: true,
      points: [
        { x: 13.5, y: REST - 0.4 },
        { x: 14.5, y: REST - 0.4 },
        { x: 14.5, y: REST },
        { x: 13.5, y: REST },
      ],
    },
  ],
  crates: [{ x: 14, y: REST + CRATE / 2, size: CRATE, density: 12, color: WOOD }],
  stains: [{ x: NEAR + 0.3, y: WELL.floor - 0.4, w: FAR - NEAR - 0.6, h: 14 }],
  thorns: [
    { points: [{ x: NEAR + 0.1, y: SHELF }, { x: WELL.left - 0.1, y: SHELF }], height: 0.8 },
    { points: [{ x: WELL.right + 0.1, y: SHELF }, { x: FAR - 0.1, y: SHELF }], height: 0.8 },
  ],
  clouds: [
    { x: 3, y: 6.6, scale: 1.1 },
    { x: 24, y: 7, scale: 1.3 },
  ].map((c) => ({ ...c, color: CLOUD })),
};
