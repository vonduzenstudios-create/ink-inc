import { bed } from './land.js';
import { clouds } from './parts.js';
import { hillside, iced, icicle, snowball, snowfield, stuck } from './winter.js';

const YARD = 15;
const SLOT = { left: 1.5, right: 5.7, deep: 1.4 };
const HATCH = 27; // the red gate at the end of the yard
const SLIDE = { x: 57, y: 6.6 }; // where the ice ends
const TUNNEL = { left: 34, high: 4.8, gate: 54 };
const PIT = { left: 44, right: 49, floor: -2.9 };
const CAVE = { left: 97, right: 114, high: 3.6 };

const slide = [[HATCH + 2, YARD], ...hillside(HATCH + 2, YARD, 53.5, 6.1, 14), [55.4, 6.2], [SLIDE.x, SLIDE.y]];

/** The whole mountain: a scale in the yard, a slide down to the valley, fires in a cave that guard a key, and the way home through a tunnel under the slide. */
export const snowedIn = {
  id: 'snowed-in',
  name: 'Snowed In',
  hint: ['The way home goes over, down and back under this mountain. Start with the scale in the yard.', 'Yard: a big snowball on the red scale. Valley: another one to put out the fires in the cave. Tunnel: cut the ice loose over the pit.'],
  spawn: { x: 10, y: YARD + 0.85 },
  exit: { x: 38, y: 0 },
  ink: { black: 9, whiteout: 6 },
  par: 7,
  brushes: ['pen'],
  time: 180,
  bounds: { left: -2, right: 120, bottom: PIT.floor - 1.5, top: YARD + 10 },
  fires: [102, 107].map((x) => ({ x, y: 0, w: 2.6 })),
  permanent: [{ x: -2, y: 5.2, w: 60, h: 20 }, { x: 60, y: -6, w: 70, h: 6 }],
  solids: [
    snowfield([
      [-1, YARD], [SLOT.left, YARD], [SLOT.left, YARD - SLOT.deep], [SLOT.right, YARD - SLOT.deep], [SLOT.right, YARD], [HATCH + 2, YARD], ...slide.map(([x, y]) => [x, y - 1.1]),
      [SLIDE.x, TUNNEL.high], [TUNNEL.left, TUNNEL.high], [TUNNEL.left, 0], [PIT.left - 0.3, 0], [PIT.left, -0.4], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, -0.4], [PIT.right + 0.3, 0], [119, 0],
    ], { sky: YARD + 20, bottom: -13 }),
    iced(slide),
    icicle((PIT.left + PIT.right) / 2, TUNNEL.high, 4.68, 2.3, { neck: 0.8 }),
    stuck(HATCH - 0.6, YARD + 4.6, 1.2, 16, { permanent: true }),
    stuck(CAVE.left, CAVE.high, CAVE.right - CAVE.left, 5, { permanent: true }),
  ],
  balls: [snowball(14, YARD, 0.45, { most: 1.6 }), snowball(79, 0, 0.45, { most: 1.55 })],
  keys: [{ x: 116.5, y: 1, lock: 'blue' }],
  scales: [{ x: (SLOT.left + SLOT.right) / 2, y: YARD - SLOT.deep, w: 3.5, needs: 100, lock: 'red', wire: [[SLOT.right - 0.3, YARD - SLOT.deep - 0.65], [HATCH, YARD - SLOT.deep - 0.65], [HATCH, YARD - 0.1]] }],
  gates: [{ x: HATCH, y: YARD, h: 4.5, lock: 'red' }, { x: TUNNEL.gate, y: 0, h: 4.6, lock: 'blue' }],
  bookmarks: [{ x: 74, y: 0 }],
  thorns: [bed(PIT.left, PIT.right, PIT.floor, 0.7)],
  clouds: clouds([8, YARD + 6, 1.3], [24, YARD + 7.5, 1.1], [44, 18, 1.4], [66, 12, 1.2], [80, 9, 1.1], [106, 12.5, 1.3]),
  holiday: {
    snow: 0.7, night: 0.8, moon: { x: 58, y: 18.5, r: 1.6 },
    snowmen: [{ x: 22, y: YARD, h: 2.4, way: -1 }, { x: 62, y: 0, h: 2.8 }],
    lights: [[[TUNNEL.left, 4.4], [39, 4.6], [43, 4.6]], [[50, 4.6], [SLIDE.x, 4.6]], [[CAVE.left, 5], [105.5, 5.6], [CAVE.right, 5]]],
  },
};
