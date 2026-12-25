import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { mortar } from '../rooftops/houses.js';
import { CRYPT, PUMPKIN, TIMBER, haunted, pumpkin, wall } from './parts.js';

const EDGE = 13.4;
const ISLE = { left: 19.6, right: 28.4 };
const TOWER = 22.8;
const PLINTH = 1.8;
const GATE = 34;
const SHOTS = [mortar(11.8, 3.5, 1, 0), mortar(8.6, 8, 1, 1)];
const STOREY = 2;
const brick = (x, y, w, h, color) => ({ x, y, w, h, density: 6, color, costume: 'haunted' });

const floor = (i) => [
  brick(TOWER - 1.25, PLINTH + i * STOREY + 0.8, 0.55, 1.6, CRYPT),
  brick(TOWER + 1.25, PLINTH + i * STOREY + 0.8, 0.55, 1.6, CRYPT),
  brick(TOWER, PLINTH + i * STOREY + 1.8, 3.6, 0.4, TIMBER),
];

/** Two crooked chimneys, two pumpkins and a haunted tower. Somebody has to do it. */
export const punkinChunkin = {
  id: 'punkin-chunkin',
  name: 'Punkin Chunkin',
  hint: ['Two loaded cannons, and a haunted tower with a lantern on every floor. The gate opens once all of them have burst.', 'Draw a thin line from each fire to the firecracker in its cannon, and keep your distance. If a lantern is still whole after that, drop something heavy on it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 39, y: 0 },
  ink: { black: 105 },
  par: 44,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 80,
  theme: haunted({
    moon: { x: TOWER + 1, y: 11, r: 2.5 },
    trees: [{ x: 31.4, y: 0, h: 5.6, way: -1 }],
    fences: [{ x: 35.4, y: 0, w: 6 }],
    mist: 1.2,
  }),
  bounds: { left: -2, right: 43, bottom: -6, top: 15 },
  fires: [{ x: 7.8, y: 0, w: 1.1 }, { x: 3.4, y: 4.6, w: 1.1 }],
  solids: [
    yard([[-1, 0], [EDGE, 0], [EDGE, -5], [ISLE.left, -5], [ISLE.left, 0], [42, 0]], 25),
    wall(1.4, 4, 5.4, 4.6),
    { color: CRYPT, points: wall(TOWER - 2.1, 0, TOWER + 2.1, PLINTH).points },
    wall(GATE - 0.6, 3.2, GATE + 0.6, 25),
    ...SHOTS.flatMap(({ solids }) => solids),
  ],
  gates: [{ x: GATE, y: 0, h: 3.2, lock: 'red' }],
  blocks: [...SHOTS.map(({ cracker }) => ({ ...cracker, bang: 2.4 })), ...[0, 1, 2].flatMap(floor)],
  balls: [
    ...SHOTS.map(({ present: { x, y } }) => ({ x, y, r: 0.46, kind: 'pumpkin', color: PUMPKIN, density: 100 })),
    ...[0, 1, 2].map((i) => pumpkin(TOWER, PLINTH + i * STOREY, 0.5, { smash: 5, lock: 'red' })),
  ],
  thorns: [bed(EDGE, ISLE.left, -5)],
};
