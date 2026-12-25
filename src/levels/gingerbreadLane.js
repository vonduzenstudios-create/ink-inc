import { APPLE, DOOR, GRASS, STONE, WOOD } from '../art/palette.js';
import { box, clouds, smooth, yard } from './shapes.js';

const TOP = 13.4;
const GUMDROP = { x: 9.4, r: 1.8 };
const POST = { x: 11.9, w: 1, h: 1.7 };
const DEEP = 0.35; // the post stands in a groove, or the gumdrop would push it off
const HOUSES = [[36, 3], [46, 1.5]]; // on terraces, so that the gumdrop keeps its speed
const DISH = { x: 56.4, half: 3.6, floor: -1.1 };
const GATE = 65;
const COOKIE = 0xc98a4b;

/** A gingerbread house: two walls of thick cookies, a floor between them and a roof with a chimney. They slip, so that nothing jams. */
const house = ([x, ground], i) => {
  const cookie = (cx, y, w, h, extra) => ({ x: x + cx, y: ground + y, w, h, density: 6, friction: 0.08, color: COOKIE, ginger: true, ...extra });
  return [
    ...[0, 1, 2].flatMap((k) => [cookie(-1.7, 0.52 + k * 1.04, 0.8, 1.02), cookie(1.7, 0.52 + k * 1.04, 0.8, 1.02)]),
    cookie(0, 3.4, 4.8, 0.5),
    ...[0, 1].flatMap((k) => [cookie(-1.2, 4.2 + k * 1.04, 0.8, 1.02), cookie(1.2, 4.2 + k * 1.04, 0.8, 1.02)]),
    cookie(0, 5.98, 3.8, 0.45, { color: [APPLE, GRASS][i] }),
    cookie(0.9, 6.7, 0.6, 0.95, { color: DOOR }),
  ];
};

/** A giant gumdrop waits behind a post on top of a hill, and gingerbread houses fill the lane below. The gate at the end wants its weight. */
export const gingerbreadLane = {
  id: 'gingerbread-lane',
  name: 'Gingerbread Lane',
  hint: ['Two gingerbread houses fill the whole lane, and the gate behind them wants something really heavy. Like this gumdrop.', 'Draw a line from the fire, over the gumdrop, to the wooden post in front of it. It burns like a fuse. Then watch it go.'],
  spawn: { x: 0.6, y: TOP + 0.85 },
  exit: { x: GATE + 5, y: 0 },
  ink: { black: 45 },
  par: 14,
  brushes: ['fineTip', 'pen'],
  time: 140,
  bounds: { left: -2, right: GATE + 9, bottom: DISH.floor - 1.5, top: TOP + 7 },
  holiday: { snow: 0.3, night: true, moon: { x: 27, y: 18, r: 1.5 }, lights: [[[31, 10.6], [38.5, 11.6], [46, 9.6], [54, 7.6], [GATE - 0.8, 6]]] },
  trees: [{ x: 31.6, y: 3, h: 5 }, { x: 41, y: 2.2, h: 5.6 }, { x: 51.4, y: 1, h: 5 }],
  fires: [{ x: 4.4, y: TOP, w: 1.4 }],
  solids: [
    yard([
      [-1, TOP], [6.4, TOP], [POST.x - 0.55, TOP - 0.4], [POST.x - 0.55, TOP - 0.4 - DEEP], [POST.x + 0.55, TOP - 0.4 - DEEP], [POST.x + 0.55, TOP - 0.4],
      ...smooth([[POST.x + 0.55, TOP - 0.4], [15, TOP - 1.6], [22, 6.4], [27, 3.4], [30, 3]]), [40, 3], [42, 1.5], [50, 1.5],
      [DISH.x - DISH.half, DISH.floor], [DISH.x + DISH.half, DISH.floor], [DISH.x + DISH.half + 0.8, 0], [GATE + 8, 0],
    ], TOP + 14),
    { color: STONE, superglue: true, permanent: true, points: box(GATE - 0.8, 2.8, GATE + 0.8, TOP + 14) },
  ],
  blocks: [{ x: POST.x, y: TOP - 0.4 - DEEP + POST.h / 2 + 0.01, w: POST.w, h: POST.h, density: 200, color: WOOD, burns: true }, ...HOUSES.flatMap(house)],
  boulders: [{ x: GUMDROP.x, y: TOP - 0.19 + GUMDROP.r * 1.01, r: GUMDROP.r, color: APPLE }],
  scales: [{ x: DISH.x, y: DISH.floor, w: 6.2, needs: 300, lock: 'red', wire: [[DISH.x + 3.6, DISH.floor - 0.4], [GATE, DISH.floor - 0.4], [GATE, -0.2]] }],
  gates: [{ x: GATE, y: 0, h: 2.8, lock: 'red' }],
  clouds: clouds([[20, 17, 1.2], [34, 13.4, 1.4], [48, 11.4, 1.2], [58, 9, 1.3]]),
};
