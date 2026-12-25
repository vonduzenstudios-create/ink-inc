import { APPLE, STONE, WOOD } from '../art/palette.js';
import { room, stuck, SUGAR } from './indoors.js';

const MANTEL = 7.4;
const SOCK = { left: 14, right: 16.8, bottom: 4 };
const SHELF = { left: 22.4, right: 37, y: 8.8 };
const HEARTH = { left: 10.4, right: 21.4 };

/** The apples go in the stocking over the fireplace: one along the mantel, one over a slide from the bookshelf. */
export const stockingStuffer = {
  id: 'stocking-stuffer',
  name: 'Stocking Stuffer',
  hint: ['Somebody forgot to fill the stocking. Two apples would do, if the way to it didn’t lead over the fireplace.', 'Push the first apple along the mantel into the stocking. Then glue a marker line from the bookshelf down to the stocking. It carries you up there, and the other apple down.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 31.6, y: SHELF.y },
  ink: { black: 90, glue: 60 },
  par: 50,
  brushes: ['pen', 'marker'],
  time: 120,
  bounds: { left: -2, right: 38, bottom: -2, top: 16 },
  holiday: { indoors: true },
  fires: [12.2, 14.6, 17, 19.4].map((x) => ({ x, y: 0, w: 2 })),
  solids: [
    room([[-1, 0], [37, 0]], 24, -8),
    stuck(4.2, 0, 6, 2.4, WOOD), stuck(6, 0, 9, 4.9, WOOD),
    stuck(9, MANTEL - 0.7, SOCK.left, MANTEL),
    stuck(9, 0, HEARTH.left, MANTEL - 0.7), stuck(HEARTH.right, 0, HEARTH.right + 1, 5.2),
    // The stocking, with its toe to the right and a white hem.
    { color: APPLE, superglue: true, points: [[14, 4], [14, 3.4], [18.6, 3.4], [18.9, 4.2], [18.4, 4.9], [17.3, 5.1], [17.3, MANTEL - 0.6], [16.8, MANTEL - 0.6], [16.8, 4]].map(([x, y]) => ({ x, y })) },
    stuck(SOCK.right, MANTEL - 0.6, SOCK.right + 0.6, MANTEL + 0.1, SUGAR),
    { color: APPLE, superglue: true, points: [[13.5, 3.4], [14, 3.4], [14, MANTEL - 0.7], [13.5, MANTEL - 0.7]].map(([x, y]) => ({ x, y })) },
    stuck(SHELF.left, SHELF.y - 0.6, SHELF.right, SHELF.y, STONE),
    { color: STONE, superglue: true, points: [{ x: 34.6, y: SHELF.y }, { x: SHELF.right, y: SHELF.y }, { x: SHELF.right, y: SHELF.y + 1.1 }] }, // so that the apple can’t get stuck at the wall
  ],
  apples: [{ x: 11.4, y: MANTEL + 0.56, r: 0.55 }, { x: 25.4, y: SHELF.y + 0.56, r: 0.55 }],
  basket: { x: (SOCK.left + SOCK.right) / 2, y: SOCK.bottom, w: SOCK.right - SOCK.left - 0.1, h: 2.8, hang: true },
  trees: [{ x: 31.6, y: SHELF.y, h: 7 }, { x: 30, y: 0, h: 8 }],
};
