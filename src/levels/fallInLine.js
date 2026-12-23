import { STONE } from '../art/palette.js';
import { clouds, yard } from './shapes.js';

const NEAR = 11;
const FLOOR = -7;
const SLOT = { deep: 1.2, room: 0.25 };
const WIDE = 2.2;
const COLUMNS = [16, 21.6, 27.2]; // their middles
const FAR = 32.2;
const LOW = 3;
const CEILING = 10.6;

/** Stone columns hang over the thorns. Cut off, each drops into the hole below it. Only a long one reaches high enough. */
export const fallInLine = {
  id: 'fall-in-line',
  name: 'Fall in Line',
  hint: ['Three columns, three holes right below them.', 'Cut the columns off right under the ceiling. If you cut lower, the piece that falls is too short to stand on.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: FAR + 5.5, y: 0 },
  ink: { black: 18, whiteout: 24 },
  par: 20,
  brushes: ['pen'],
  time: 90,
  bounds: { left: -2, right: FAR + 10, bottom: FLOOR - SLOT.deep - 1, top: 13 },
  solids: [
    yard([
      [-1, 0], [NEAR, 0], [NEAR, FLOOR],
      ...COLUMNS.flatMap((x) => {
        const half = WIDE / 2 + SLOT.room;
        return [[x - half, FLOOR], [x - half, FLOOR - SLOT.deep], [x + half, FLOOR - SLOT.deep], [x + half, FLOOR]];
      }),
      [FAR, FLOOR], [FAR, 0], [FAR + 9, 0],
    ], 22),
    {
      // The ceiling and the columns in one piece.
      color: STONE,
      points: [
        ...COLUMNS.flatMap((x) => [
          { x: x - WIDE / 2, y: CEILING }, { x: x - WIDE / 2, y: LOW }, { x: x + WIDE / 2, y: LOW }, { x: x + WIDE / 2, y: CEILING },
        ]),
        { x: FAR - 2, y: CEILING }, { x: FAR - 2, y: 22 }, { x: NEAR + 2, y: 22 }, { x: NEAR + 2, y: CEILING },
      ],
    },
  ],
  thorns: [NEAR, ...COLUMNS.map((x) => x + WIDE / 2 + SLOT.room)].map((left, i) => ({
    points: [{ x: left + 0.1, y: FLOOR }, { x: (COLUMNS[i] ? COLUMNS[i] - WIDE / 2 - SLOT.room : FAR) - 0.1, y: FLOOR }],
    height: 1,
  })),
  clouds: clouds([[4, 8, 1.3], [37, 8.4, 1.2]]),
};
