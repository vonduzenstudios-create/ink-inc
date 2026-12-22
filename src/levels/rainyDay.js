import { CLOUD, GRASS } from '../art/palette.js';

const WATER = -1.2;
const SHORE = 10; // where the start's bank dips into the water
const FAR = 47; // the edge of the far bank
const BANK = -0.4;

/**
 * Level 5, an open one. The yard is flooded, and the player is made of ink, so they must stay
 * dry. A steady wind blows toward the exit and a slow current runs against it. The wind is weak
 * just above the water, so a tall sail catches far more of it than a floating loop does.
 */
export const rainyDay = {
  id: 'rainy-day',
  name: 'Rainy Day',
  hint: 'Get across without getting wet. Hollow things float, and the wind is on your side.',
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 6, y: BANK },
  ink: { black: 90 },
  par: 30,
  brushes: ['pen'],
  time: 135,
  bounds: { left: -2, right: FAR + 11, bottom: -6.5, top: 11 },
  rain: 0.8,
  // It reaches over the banks on both sides, so that waves can run up them and drain back.
  water: [{ x: SHORE - 3, y: WATER, w: FAR - SHORE + 3, current: -0.9 }],
  winds: [{ x: 4, y: WATER, w: FAR - 2, h: 12.2, vx: 26, gust: 0.2, shelter: 0.95 }],
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -16 },
        { x: FAR + 18, y: -16 },
        { x: FAR + 18, y: 16 },
        { x: FAR + 10, y: 16 },
        { x: FAR + 10, y: BANK },
        { x: FAR, y: BANK },
        { x: FAR - 3, y: -1.5 }, // a beach, so that a loop can roll out of the water
        { x: FAR - 7, y: -3.6 },
        { x: FAR - 10, y: -5.2 },
        { x: SHORE + 7, y: -5.2 },
        { x: SHORE + 3, y: -3.6 },
        { x: SHORE, y: WATER },
        { x: SHORE - 3, y: 0 },
        { x: -1, y: 0 },
        { x: -1, y: 16 },
        { x: -8, y: 16 },
      ],
    },
  ],
  clouds: [3, 13, 23, 34, 45, 54].map((x, i) => ({
    x,
    y: [8, 9.2, 7.8, 9.4, 8.2, 9][i],
    scale: [1.3, 1.5, 1.2, 1.6, 1.3, 1.1][i],
    color: CLOUD,
  })),
};
