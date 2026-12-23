import { APPLE, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';
import { clouds } from './parts.js';

const TOP = 12.5;
const NEAR = 20;
const FAR = 27.5;
const FLOOR = -6;
const ROCK = 1.35;
const CASTLE = 31;
const MOAT = { left: CASTLE + 7.2, right: CASTLE + 12, floor: -2.2 }; // where most of the castle ends up
const SAND = 0xe8c98a;

/** Two towers of blocks with a wall between them, and battlements on top. */
const castle = (x) => {
  const block = (cx, cy, w, h, color = SAND) => ({ x: x + cx, y: cy, w, h, density: 14, color });
  const storey = (y) => [block(0, y + 0.6, 1.6, 1.2), block(6, y + 0.6, 1.6, 1.2)];
  return [
    ...[0, 1.2, 2.4, 3.6].flatMap(storey),
    ...[0, 1, 2].flatMap((row) => [0, 1, 2].map((i) => block(1.56 + i * 1.44, 0.45 + row * 0.9, 1.4, 0.9, (i + row) % 2 ? 0xd9b26e : SAND))),
    block(3, 2.95, 4.3, 0.5, 0xc08a5a),
    ...[1.4, 3, 4.6].map((cx) => block(cx, 3.5, 0.7, 0.6)),
    block(0, 5.05, 2.2, 0.5, APPLE), block(6, 5.05, 2.2, 0.5, APPLE),
    ...[-0.75, 0.75, 5.25, 6.75].map((cx) => block(cx, 5.6, 0.6, 0.6)),
  ];
};

/** A rock on top of a long hill, a gap, and a castle. A ramp on glue sends the rock flying right into it. */
export const cannonball = {
  id: 'cannonball',
  name: 'Cannonball',
  hint: ['Nobody gets past that castle. But a rock with a good run-up might.', 'Put glue in the air over the gap and draw a marker ramp from the foot of the hill, a little upward. Then climb up and push the rock.'],
  spawn: { x: 1.5, y: TOP + 0.85 },
  exit: { x: CASTLE + 19, y: 0 },
  ink: { black: 120, glue: 60 },
  par: 50,
  brushes: ['pen', 'marker'],
  time: 90,
  bounds: { left: -2, right: CASTLE + 24, bottom: FLOOR - 1, top: 19 },
  solids: [
    { color: GRASS, points: land([[-1, TOP], [5.6, TOP], [8, TOP - 1], [15, 2.2], [17.5, 0.6], [NEAR, 0], [NEAR, FLOOR], [FAR, FLOOR], [FAR, 0], [MOAT.left, 0], [MOAT.left, MOAT.floor], [MOAT.right, MOAT.floor], [MOAT.right, 0], [CASTLE + 23, 0]], { sky: 28, bottom: -13 }) },
    { color: STONE, superglue: true, points: box(CASTLE + 9, 7, 1.6, 22) },
  ],
  blocks: castle(CASTLE),
  boulders: [{ x: 4, y: TOP + ROCK, r: ROCK, color: STONE }],
  thorns: [bed(NEAR, FAR, FLOOR)],
  clouds: clouds([14, 14.5, 1.3], [25, 9, 1.4], [37, 12, 1.3], [51, 9, 1.2]),
};
