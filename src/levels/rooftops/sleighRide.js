import { SNOW } from '../../art/palette.js';
import { yard } from '../shapes.js';
import { bricks } from '../toys.js';
import { BRICK, SLATE, WRAPS, eve, windows } from './houses.js';

const STREET = -6;
const HOUSES = [
  // The roof of each from its left to its right end.
  [[-10, 21.9], [-5.5, 21.4], [10, 12.78], [12, 11.8], [14, 11.05], [16, 10.55], [18.2, 10.35], [20.6, 10.75]],
  [[29.3, 5.8], [33, 4.6], [37, 3.5], [42, 2.8], [46, 2.6], [49.5, 3]],
  [[56.5, -0.9], [61, -1.6], [80, -1.8], [86, 0], [92, 4]],
];
const EAVES = 0.9;
const WEDGE = { x: 1, y: 17.79 }; // holds the sleigh
const PILE = 14.6;

/** The roof of a house, which hangs over a little, and the house below it. */
const house = (roof) => {
  const [left, right] = [roof[0][0], roof.at(-1)[0]];
  const lowest = Math.min(...roof.map(([, y]) => y)) - EAVES;
  return [
    { color: SLATE, permanent: true, superglue: true, points: [{ x: left, y: lowest }, { x: right, y: lowest }, ...roof.map(([x, y]) => ({ x, y })).reverse()] },
    { color: BRICK, superglue: true, points: [{ x: left + 0.8, y: STREET }, { x: right - 0.8, y: STREET }, { x: right - 0.8, y: lowest }, { x: left + 0.8, y: lowest }] },
  ];
};

/** What stands in the way of the sleigh: heaps of snow, which white-out takes off the roof. */
const heap = (x, y, w, h, slope) => ({ color: SNOW, superglue: true, points: [{ x: x - w / 2, y: y + (w / 2) * slope - 0.15 }, { x: x + w / 2, y: y - (w / 2) * slope - 0.15 }, { x: x + w * 0.4, y: y - w * 0.4 * slope + h * 0.7 }, { x: x + w * 0.1, y: y + h }, { x: x - w * 0.4, y: y + w * 0.4 * slope + h * 0.8 }] });

/** Two heaps of snow hold up a sleigh. Without them it flies from roof to roof. */
export const sleighRide = {
  id: 'sleigh-ride',
  name: 'Sleigh Ride',
  hint: ['The sleigh would love to go, but there is snow in its way. Look at the whole roof before you leave.', 'First brush away the heap at the bottom of the roof, climb into the sleigh, and then brush away the one that holds it.'],
  spawn: { x: -8, y: 22.6 },
  exit: { x: 79, y: -1.77 },
  ink: { whiteout: 12 },
  par: 8,
  brushes: [],
  time: 45,
  holiday: eve([30, 22, 2.4], [[[21, 11], [29.3, 9.6], [49.5, 7], [56.5, 4]]], 0.6),
  bounds: { left: -11, right: 93, bottom: STREET - 1, top: 29 },
  solids: [{ ...yard([[-10, STREET], [92, STREET]], 40), color: BRICK }, ...HOUSES.flatMap(house), heap(WEDGE.x, WEDGE.y, 0.7, 0.8, 0.556), heap(PILE, 10.9, 1.5, 1.5, 0.28)],
  blocks: [
    { x: -1.75, y: 20.29, w: 4, h: 1.6, sleigh: true, steady: 4, angle: -0.508 },
    ...bricks(66.5, -1.47, 2, 5, { w: 0.9, h: 0.6, density: 5 }),
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 72 + (i % 3) * 1.05 + (i > 2 ? 0.5 : 0), y: -1.09 + (i > 2 ? 1.02 : 0), w: 1, h: 1, density: 8, gift: true, color: WRAPS[i % 5], ribbon: 0xffffff })),
  ],
  thorns: [[20.6, 29.3], [49.5, 56.5]].map(([a, b]) => ({ points: [{ x: a, y: STREET }, { x: b, y: STREET }], height: 1 })),
  windows: windows([-7, -3, 1, 5, 9, 13, 17], [5, 1]).concat(windows([34, 38, 42, 46], [-1.6]), windows([64, 68, 72, 76, 80, 84, 88], [-4.2])),
};
