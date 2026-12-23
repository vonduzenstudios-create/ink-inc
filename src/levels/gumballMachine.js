import { APPLE, GRASS, STONE } from '../art/palette.js';
import { bed, box, land } from './land.js';
import { clouds } from './parts.js';
import { heap } from './toys.js';

const JAR = { left: 3.6, right: 10.8, bottom: 4.6, top: 10.6, wall: 0.6 };
const GATE = { w: 0.6, h: 1.9 };
const SLOT = JAR.right; // the gate slides here, between the jar and the wall right of it
const MOUTH = JAR.bottom + 1.5;
const PIT = { left: 17, right: 25, floor: -3.2 };

/** A jar full of gumballs with a gate. Pull the gate up and they all pour into the pit, which then is no pit any more. */
export const gumballMachine = {
  id: 'gumball-machine',
  name: 'Gumball Machine',
  hint: ['Coffee takes every line over that pit. But if it were full of something, you could walk across.', 'Tie a rope to the red gate, lead it up and over the purple block, and hang on it, or hang something heavy on it.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: PIT.right + 6, y: 0 },
  ink: { black: 90 },
  par: 24,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: PIT.right + 11, bottom: PIT.floor - 1, top: 16 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [12, 0], [PIT.left, -0.6], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [PIT.right + 10, 0]], { sky: 25, bottom: -10 }) },
    // The jar: its left side, a floor that slopes to the gate, and the lip over the gate.
    { color: STONE, superglue: true, points: box(JAR.left - JAR.wall, JAR.bottom + 0.6, JAR.wall, JAR.top - JAR.bottom - 0.6) },
    { color: STONE, superglue: true, points: [{ x: JAR.left - JAR.wall, y: JAR.bottom + 0.6 }, { x: JAR.right + 2.4, y: JAR.bottom - 0.9 }, { x: JAR.right + 2.4, y: JAR.bottom - 0.4 }, { x: JAR.left, y: JAR.bottom + 1.2 }, { x: JAR.left - JAR.wall, y: JAR.bottom + 1.2 }] },
    { color: STONE, superglue: true, points: box(SLOT - JAR.wall - 0.1, MOUTH, JAR.wall, JAR.top - MOUTH) },
    { color: STONE, superglue: true, points: box(SLOT + GATE.w + 0.1, MOUTH, JAR.wall, JAR.top - MOUTH) },
    { color: STONE, superglue: true, points: box(SLOT + 1.7, 13, 1.4, 1.2) },
  ],
  blocks: [{ x: SLOT + GATE.w / 2, y: JAR.bottom - 0.03 + GATE.h / 2, ...GATE, density: 10, color: APPLE }],
  balls: heap(JAR.left + 0.05, JAR.bottom + 1.3, 6, 7, 0.48),
  stains: [{ x: PIT.left + 1.6, y: PIT.floor, w: PIT.right - PIT.left - 3.2, h: 19 }],
  thorns: [bed(PIT.left, PIT.right, PIT.floor, 0.8)],
  clouds: clouds([1, 13, 1.1], [29, 8.5, 1.3]),
};
