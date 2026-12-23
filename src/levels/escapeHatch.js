import { clouds, yard } from './shapes.js';

const WALL = 12;
const TOP = 5.5;
const RIGHT = 25;
const SKY = 22;

/**
 * Up a cliff in a balloon, from the inside: a circle around the player, filled with helium. The wind takes it over
 * the ledge, and correction fluid lets them out before they run out of breath.
 */
export const escapeHatch = {
  id: 'escape-hatch',
  name: 'Escape Hatch',
  hint: ['You can be the passenger inside your own balloon. Just remember how to get out.', 'Draw a big circle around yourself and fill it with helium. When the wind has blown it over the ledge, cut it open with correction fluid.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: RIGHT - 3, y: TOP },
  ink: { black: 36, helium: 36, whiteout: 9 },
  par: 38,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: RIGHT + 1, bottom: -2, top: TOP + 7 },
  winds: [{ x: 2, y: TOP - 0.5, w: RIGHT - 2, h: 7.5, vx: 16, gust: 0.1, shelter: 0 }],
  solids: [
    yard([[-1, 0], [WALL, 0], [WALL, TOP], [RIGHT, TOP]], SKY),
  ],
  clouds: clouds([[3.5, 4.2, 1.2]]),
};
