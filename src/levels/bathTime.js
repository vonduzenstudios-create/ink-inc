import { STONE, WOOD } from '../art/palette.js';
import { box, clouds, yard } from './shapes.js';

const PIT = { left: 11, right: 19, floor: -7 };
const TUB = { left: 9.5, right: 20.5, floor: 5, water: 9.2, top: 10, thick: 0.6 };
const RAFT = { w: 6, h: 0.7, y: PIT.floor + 1.6 };

/** A raft lies at the bottom of a deep pit, under a full tub. A hole in the tub fills the pit, and the raft comes up. */
export const bathTime = {
  id: 'bath-time',
  name: 'Bath Time',
  hint: ['The raft is down there and the water is up there. That is the wrong way round.', 'Erase a piece of the bottom of the tub. The water fills the pit, and the raft floats up. Then hop across.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: PIT.right + 6, y: 0 },
  ink: { black: 12, whiteout: 9 },
  par: 7,
  brushes: ['pen'],
  time: 75,
  bounds: { left: -2, right: PIT.right + 11, bottom: PIT.floor - 1, top: 12.5 },
  water: [{ x: TUB.left, y: TUB.water, w: TUB.right - TUB.left }],
  solids: [
    yard([[-1, 0], [PIT.left, 0], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, 0], [PIT.right + 10, 0]], 20),
    {
      color: STONE,
      superglue: true,
      points: [
        { x: TUB.left - TUB.thick, y: TUB.floor - TUB.thick },
        { x: TUB.right + TUB.thick, y: TUB.floor - TUB.thick },
        { x: TUB.right + TUB.thick, y: TUB.top },
        { x: TUB.right, y: TUB.top },
        { x: TUB.right, y: TUB.floor },
        { x: TUB.left, y: TUB.floor },
        { x: TUB.left, y: TUB.top },
        { x: TUB.left - TUB.thick, y: TUB.top },
      ],
    },
    // The raft rests on these, so that water gets under it.
    ...[PIT.left + 2, PIT.right - 2.4].map((x) => ({ color: STONE, permanent: true, points: box(x, PIT.floor, x + 0.4, RAFT.y - RAFT.h / 2) })),
  ],
  blocks: [{ x: (PIT.left + PIT.right) / 2, y: RAFT.y + 0.02, w: RAFT.w, h: RAFT.h, density: 12, color: WOOD }],
  clouds: clouds([[4, 7, 1.2], [26, 7.6, 1.2]]),
};
