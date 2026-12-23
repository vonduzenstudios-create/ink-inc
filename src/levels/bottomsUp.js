import { STONE } from '../art/palette.js';
import { clouds, yard } from './shapes.js';

const TRAY = { left: 5.5, right: 13, floor: 4, water: 5.1, wall: 7.4, lip: 5.5, thick: 0.6 };
const FIRES = [15, 17.2, 19.4, 21.6];
const DRAIN = { left: 23.6, right: 26.2, floor: -7 };

/** A tray of water next to a row of fires. Tipping the page pours it out over the edge, like a baking tray. */
export const bottomsUp = {
  id: 'bottoms-up',
  name: 'Bottoms Up',
  hint: ['Too much fire to jump over, and a tray full of water next to it.', 'Hold E until the water runs over the edge of the tray and down on the fires. Then wait until it has drained.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: DRAIN.right + 6, y: 0 },
  ink: { black: 9 },
  par: 4,
  brushes: ['pen'],
  time: 75,
  tilt: true,
  bounds: { left: -2, right: DRAIN.right + 11, bottom: DRAIN.floor - 1, top: 11 },
  water: [{ x: TRAY.left, y: TRAY.water, w: TRAY.right - TRAY.left }],
  fires: FIRES.map((x) => ({ x, y: -0.8, w: 2 })),
  solids: [
    yard([
      [-1, 0], [12.4, 0], [13.4, -0.8], [DRAIN.left, -0.8], [DRAIN.left, DRAIN.floor], [DRAIN.right, DRAIN.floor], [DRAIN.right, 0], [DRAIN.right + 10, 0],
    ], 19),
    {
      color: STONE,
      superglue: true,
      points: [
        { x: TRAY.left - TRAY.thick, y: TRAY.floor - TRAY.thick },
        { x: TRAY.right + 0.4, y: TRAY.floor - TRAY.thick },
        { x: TRAY.right + 0.4, y: TRAY.lip },
        { x: TRAY.right, y: TRAY.lip },
        { x: TRAY.right, y: TRAY.floor },
        { x: TRAY.left, y: TRAY.floor },
        { x: TRAY.left, y: TRAY.wall },
        { x: TRAY.left - TRAY.thick, y: TRAY.wall },
      ],
    },
  ],
  clouds: clouds([[2.4, 7.6, 1], [18, 8, 1.4], [31, 7, 1.2]]),
};
