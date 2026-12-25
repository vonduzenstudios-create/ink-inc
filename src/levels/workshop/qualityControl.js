import { glued, thornsOn, yard } from '../shapes.js';
import { indoors, lightsAcross } from './look.js';

const PIT = { left: 7, right: 60, floor: -5 };
const belt = (from, to, speed) => ({ x: (from + to) / 2, y: 0, w: to - from, speed });
const wrecker = (x, angle, length = 6.4) => ({ x, y: length + 1.15, length, r: 0.95, angle });

/** Now the player is on the belts: under bars that only let the short ones through, and past everything that tests how strong they are. */
export const qualityControl = {
  id: 'quality-control',
  name: 'Quality Control',
  hint: ['Every toy is tested before it leaves, and today that includes you. Hold Down to duck under the bars.', 'Wait for the ball to swing away before you go past. The middle belt runs backward, so keep running. A line over a gap is a good idea.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 65, y: 0 },
  ink: { black: 24 },
  par: 8,
  brushes: ['pen'],
  time: 60,
  bounds: { left: -2, right: 70, bottom: PIT.floor - 1, top: 12 },
  solids: [
    yard([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [69, 0]], 22),
    glued(12.6, 0.95, 13.8, 22),
    glued(48.4, 0.95, 49.6, 22),
    glued(53.4, 0.95, 54.6, 22),
  ],
  belts: [belt(7.3, 24.5, 2.6), belt(28, 44, -1.4), belt(46.4, 59.7, 4.2)],
  swings: [wrecker(20, 1.05), wrecker(36, -1.05)],
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  ...indoors(lightsAcross(0, 11, 9.4), lightsAcross(56, 68, 9.4)),
};
