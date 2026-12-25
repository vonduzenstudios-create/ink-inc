import { APPLE, DOOR, GRASS, STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const TRACK = { left: 6.4, bend: 11.6, high: 12.1, low: 11.7, end: 25.5 }; // the gumdrop starts on the flat part
const THICK = 0.7;
const DROP = 1.8; // radius of the gumdrop
const POST = { w: 1.1, h: 1.3 };
const HOUSES = [[33, 3], [43, 2], [53, 1]]; // on terraces, so that the gumdrop keeps its speed
const DISH = { x: 65, half: 2.4, floor: -1.7 };
const GATE = 72;
const COOKIE = 0xc98a4b;

const flat = (x) => TRACK.high + ((x - TRACK.left) / (TRACK.bend - TRACK.left)) * (TRACK.low - TRACK.high);
const POST_AT = TRACK.bend - 1;

/** A gingerbread house: two walls of thick cookies, a floor between them and a roof with a chimney. */
const house = ([x, ground], i) => {
  const cookie = (cx, y, w, h, extra) => ({ x: x + cx, y: ground + y, w, h, density: 9, friction: 0.12, color: COOKIE, ginger: true, ...extra });
  return [
    ...[0, 1, 2].flatMap((k) => [cookie(-1.7, 0.52 + k * 1.04, 0.8, 1.02), cookie(1.7, 0.52 + k * 1.04, 0.8, 1.02)]),
    cookie(0, 3.4, 4.8, 0.5),
    ...[0, 1].flatMap((k) => [cookie(-1.2, 4.2 + k * 1.04, 0.8, 1.02), cookie(1.2, 4.2 + k * 1.04, 0.8, 1.02)]),
    cookie(0, 5.98, 3.8, 0.45, { color: [APPLE, GRASS, DOOR][i] }),
    cookie(0.9, 6.7, 0.6, 0.95),
  ];
};

/** A giant gumdrop waits behind a post on top of a slide, and three gingerbread houses stand in the lane below it. */
export const gingerbreadLane = {
  id: 'gingerbread-lane',
  name: 'Gingerbread Lane',
  hint: ['Three gingerbread houses fill the whole lane, and the gate at its end wants something heavy. That gumdrop up there looks heavy.', 'Draw a line from the fire up to the wooden post that holds the gumdrop. It burns like a fuse. Stay on the left until everything has come down.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: GATE + 5, y: 0 },
  ink: { black: 45 },
  par: 16,
  brushes: ['fineTip', 'pen'],
  time: 80,
  bounds: { left: -2, right: GATE + 9, bottom: DISH.floor - 1.5, top: 18 },
  fires: [{ x: 5, y: 0, w: 1.4 }],
  solids: [
    yard([[-1, 0], [17.4, 0], [17.4, 3], [37, 3], [39, 2], [47, 2], [49, 1], [57, 1], [59, 0], [DISH.x - DISH.half - 1.4, 0], [DISH.x - DISH.half, DISH.floor], [DISH.x + DISH.half, DISH.floor], [DISH.x + DISH.half, 0], [GATE + 8, 0]], 24),
    {
      color: STONE, superglue: true,
      points: [
        [TRACK.left, TRACK.high - THICK], [TRACK.bend, TRACK.low - THICK], [18, 6.1], [22, 3.7], [TRACK.end, 3], [TRACK.end + 0.1, 3.05], [22.4, 4.5], [18.6, 6.8], [TRACK.bend, TRACK.low], [TRACK.left + 0.6, TRACK.high], [TRACK.left + 0.6, 15.6], [TRACK.left, 15.6],
      ].map(([x, y]) => ({ x, y })),
    },
    { color: STONE, superglue: true, permanent: true, points: box(GATE - 0.8, 2.8, GATE + 0.8, 24) },
  ],
  blocks: [{ x: POST_AT, y: flat(POST_AT) + POST.h / 2 + 0.06, ...POST, density: 200, color: WOOD, burns: true }, ...HOUSES.flatMap(house)],
  boulders: [{ x: POST_AT - POST.w / 2 - DROP - 0.05, y: flat(POST_AT - POST.w / 2 - DROP) + DROP * 1.01 + 0.05, r: DROP, color: APPLE }],
  scales: [{ x: DISH.x, y: DISH.floor, w: 3.4, needs: 300, lock: 'red', wire: [[DISH.x + 1.9, DISH.floor - 0.4], [GATE, DISH.floor - 0.4], [GATE, -0.2]] }],
  gates: [{ x: GATE, y: 0, h: 2.8, lock: 'red' }],
  clouds: clouds([[2, 10, 1], [28, 11, 1.4], [45, 10.4, 1.2], [60, 9, 1.3]]),
};
