import { APPLE, DOOR, GRASS, STONE } from '../../art/palette.js';
import { box } from '../land.js';
import { yard } from '../shapes.js';
import { bricks, rocket } from '../toys.js';
import { BLUE, indoors, lightsAcross, PINK } from './look.js';

const BELT = { from: 17, to: 30, y: 3.9 };
const WALLS = [34, 41];
const GRATE = 2.5; // where the fire is, high enough to walk under it
const ROOF = 4.6;
const COLORS = [APPLE, BLUE, DOOR, GRASS, PINK];
const toy = (x, y, i, bang) => ({ x, y: y + 0.45, w: 0.62, h: 0.9, density: 14, color: COLORS[i % 5], bang });

/** Toys that explode go to the end of the belt, where a fire is waiting, right beside a wall that has to go. */
export const returnsDepartment = {
  id: 'returns-department',
  name: 'Returns Department',
  hint: ['These toys were sent back because they explode. That could be useful. The belt runs while there are 130 kg on the red plate.', 'You are too light, and you would not want to stand there. Draw a big box over the red plate, fill it with the paint bucket and step back.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 58, y: 0 },
  ink: { black: 200 },
  par: 66,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: 68, bottom: -2, top: 17 },
  solids: [
    yard([[-1, 0], [67, 0]], 28),
    { color: STONE, superglue: true, points: box(30.7, GRATE - 0.5, 2, 0.5) },
    { color: STONE, superglue: true, points: box(WALLS[0] - 0.4, ROOF, WALLS[1] - WALLS[0] + 3, 0.6) },
  ],
  fires: [{ x: 31.7, y: GRATE, w: 1.8 }],
  scales: [{ x: 11, y: 0, w: 3.4, needs: 130, lock: 'red', wire: [[11, -0.95], [BELT.from + 1, -0.95]] }],
  belts: [{ x: (BELT.from + BELT.to) / 2, y: BELT.y, w: BELT.to - BELT.from, speed: 2.4, lock: 'red' }],
  blocks: [
    ...WALLS.flatMap((x) => bricks(x, 0, 2, 7, { w: 1, h: 0.65, density: 34 })),
    ...[19, 21, 23, 25].map((x, i) => toy(x, BELT.y, i, 2.2)),
    ...[0, 1, 2].map((i) => toy(WALLS[0] + 3 + i * 1.3, 0, i + 1, 2.4)),
    ...[0, 1, 2, 3].map((i) => rocket(WALLS[0] + 0.8 + i * 2.4, ROOF + 0.6 + 0.7, { color: COLORS[i], bang: 1.3, h: 1.4 })),
  ],
  ...indoors(lightsAcross(0, 66, 12.6)),
};
