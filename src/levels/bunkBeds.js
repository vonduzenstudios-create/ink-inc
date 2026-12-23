import { CLOUD, GRASS, STONE } from '../art/palette.js';
import { bed } from './land.js';

const RIGHT = 10;
const PIT = { left: 4, right: 8.4, floor: -3 };
const FIRST = { x: 3.2, y: 5.2 }; // a shelf on the left
const SECOND = { x: 7.2, y: 10.4 }; // and one on the right
const TOP = 14.4;
const THICK = 0.8;

/** A climb from trampoline to trampoline. Each throws the player up to the next shelf. */
export const bunkBeds = {
  id: 'bunk-beds',
  name: 'Bunk Beds',
  hint: ['Jumping on the beds is allowed here.', 'A tight line from the edge of a shelf to the wall across from it is a trampoline. Hold Jump to go higher.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: RIGHT + 4.5, y: TOP },
  ink: { black: 45 },
  par: 22,
  brushes: ['fineTip'],
  time: 90,
  bounds: { left: -2, right: RIGHT + 9, bottom: PIT.floor - 1, top: 23 },
  solids: [
    {
      color: GRASS,
      points: [
        { x: -8, y: -10 }, { x: RIGHT, y: -10 }, { x: RIGHT, y: 0 }, { x: PIT.right, y: 0 }, { x: PIT.right, y: PIT.floor }, { x: PIT.left, y: PIT.floor }, { x: PIT.left, y: 0 }, { x: -1, y: 0 },
        { x: -1, y: FIRST.y - THICK }, { x: FIRST.x, y: FIRST.y - THICK }, { x: FIRST.x, y: FIRST.y }, { x: -1, y: FIRST.y }, { x: -1, y: 30 }, { x: -8, y: 30 },
      ],
    },
    {
      color: STONE,
      points: [
        { x: RIGHT, y: -10 }, { x: RIGHT + 16, y: -10 }, { x: RIGHT + 16, y: 30 }, { x: RIGHT + 8, y: 30 }, { x: RIGHT + 8, y: TOP }, { x: RIGHT, y: TOP },
        { x: RIGHT, y: SECOND.y }, { x: SECOND.x, y: SECOND.y }, { x: SECOND.x, y: SECOND.y - THICK }, { x: RIGHT, y: SECOND.y - THICK },
      ],
    },
  ],
  thorns: [bed(PIT.left, PIT.right, PIT.floor)],
  clouds: [{ x: 8, y: 7.4, scale: 1.1 }, { x: 2.5, y: 13, scale: 1.2 }, { x: 15.5, y: 20.5, scale: 1.1 }].map((c) => ({ ...c, color: CLOUD })),
};
