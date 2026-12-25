import { glued, yard } from '../shapes.js';
import { indoors, lightsAcross } from './look.js';

const TRACK = [[5, 4.4], [8, 2.3], [10.5, 0.8], [12.6, 0], [17.4, 0], [19.5, 0.7], [22.5, 2.4], [25, 3.7], [26.5, 4], [28, 4], [38, -1.5], [43, -1.5], [52, 3.4], [55, 3.4]];

/** A wagon without an engine in a valley with steep sides. Tipping the page back and forth rocks it higher each time, until it gets over the hill. */
export const runawayWagon = {
  id: 'runaway-wagon',
  name: 'Runaway Wagon',
  hint: ['No engine today. But if you tip the page, the wagon rolls. Climb in first, because there are thorns all along the track.', 'Tip to the side that the wagon is rolling to, with Q and E in turn, like on a swing. It gets higher every time until it is over the hill.'],
  spawn: { x: 1.5, y: 7.85 },
  exit: { x: 63, y: 3.4 },
  ink: { black: 6 },
  par: 2,
  brushes: ['pen'],
  tilt: { max: 12 },
  time: 75,
  bounds: { left: -2, right: 67, bottom: -4, top: 15 },
  solids: [
    glued(5, 6.5, 12.4, 7), // a board to drop into the wagon from
    yard([[-1, 7], [5, 7], ...TRACK, [66, 3.4]], 24),
  ],
  trains: [{ x: 14.4, y: 0, wagons: 1, engine: false, free: true, speed: 0 }],
  thorns: [{ points: TRACK.map(([x, y]) => ({ x, y })), height: 0.5 }],
  stains: [{ x: 5.5, y: -2.5, w: 49, h: 9 }],
  ...indoors(lightsAcross(0, 65, 12.4)),
};
