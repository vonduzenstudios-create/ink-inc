import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { box, land } from './land.js';

const WALL = { left: 13, slot: 15, back: 16.6, right: 18.6, bottom: 2.3, top: 10 };
const PIT = { left: 9, floor: -1.6 };
const DOOR = { w: 1.4, h: 5 };

/** A wooden door slides up in a slot, but it is far too heavy to lift. A weight on a rope over the wall does it. */
export const garageDoor = {
  id: 'garage-door',
  name: 'Garage Door',
  hint: ['That wooden door only goes up, and it weighs more than you do. What could pull on it from above?', 'Draw a rope from the top of the door, up the slot and over the wall on this side. Draw a big circle on its end and fill it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 23.5, y: 0 },
  ink: { black: 135 },
  par: 45,
  brushes: ['fineTip', 'pen'],
  time: 150,
  bounds: { left: -2, right: 29, bottom: -3, top: 14 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [WALL.left - 0.6, PIT.floor], [WALL.left - 0.6, 0], [28, 0]], { sky: 22, bottom: -10 }) },
    { color: STONE, superglue: true, points: box(WALL.left, WALL.bottom, WALL.slot - WALL.left, WALL.top - WALL.bottom) },
    { color: STONE, superglue: true, points: box(WALL.back, WALL.bottom, WALL.right - WALL.back, 24 - WALL.bottom) },
  ],
  blocks: [{ x: (WALL.slot + WALL.back) / 2, y: DOOR.h / 2, w: DOOR.w, h: DOOR.h, density: 12, color: WOOD }],
  clouds: [{ x: 4, y: 7.5, scale: 1.2 }, { x: 9, y: 11.5, scale: 1 }, { x: 24, y: 8.5, scale: 1.2 }].map((c) => ({ ...c, color: CLOUD })),
};
