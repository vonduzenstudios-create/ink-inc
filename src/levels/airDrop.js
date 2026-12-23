import { STONE } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const WALL = { left: 13, right: 14.4, y: 6 };
const DIP = { left: 19, right: 24, bottom: -1.4 };
const TOP = 12;

/** An apple goes by balloon. Tipping the page steers it over the wall, and correction fluid cuts the string. */
export const airDrop = {
  id: 'air-drop',
  name: 'Air Drop',
  hint: ['Apples can fly, too. And on a tipped page, a balloon drifts to the higher side.', 'Draw a circle beside the apple, tie the two together with the fine tip, and fill the circle with helium. Tip the page to steer it over the wall, and cut the string above the basket.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 4.5, y: 0 },
  ink: { black: 36, helium: 24, whiteout: 9 },
  par: 22,
  brushes: ['fineTip', 'pen'],
  time: 135,
  tilt: true,
  bounds: { left: -2, right: 31, bottom: -3, top: TOP },
  solids: [
    yard([[-1, 0], [8, 0], [8.6, -0.25], [9.2, 0], [DIP.left, 0], [DIP.left, DIP.bottom], [DIP.right, DIP.bottom], [DIP.right, 0], [30, 0]], 20),
    { color: STONE, points: box(WALL.left, 0, WALL.right, WALL.y) },
  ],
  apples: [{ x: 8.6, y: 0.3, r: 0.45 }],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.bottom, w: DIP.right - DIP.left - 0.2, h: 1.4 },
  clouds: clouds([[4, 6.6, 1.2], [19, 8.4, 1.3], [27, 6, 1.1]]),
};
