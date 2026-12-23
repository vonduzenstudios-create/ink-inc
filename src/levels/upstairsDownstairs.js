import { WOOD } from '../art/palette.js';
import { clouds, glued, thornsOn, yard } from './shapes.js';

const HOUSE = { left: -1, right: 34 };
const ATTIC = 7;
const HATCH = { left: 13, right: 24 };
const CHUTE = 2.8; // the attic floor ends before the left wall, for a way down that no drawing blocks
const STAIRS = 6; // how far the hole in the ground floor reaches
const CELLAR = { floor: -6.5, ceiling: -3 };
const PIT = { left: 13, right: 22, floor: -10 };

/**
 * A house with three floors. The door is at the far end of the cellar, behind two gates, and the keys are at both ends of the
 * attic. One marker line is the stairs and another one crosses the hatch.
 */
export const upstairsDownstairs = {
  id: 'upstairs-downstairs',
  name: 'Upstairs, Downstairs',
  hint: ['The door is in the cellar, behind two gates. What is up in the attic?', 'Draw a long marker line from the floor to one side of the attic, and another one across the hatch to the other side. With both keys, drop down along the left wall.'],
  spawn: { x: 9, y: 0.85 },
  exit: { x: 30.5, y: CELLAR.floor },
  ink: { black: 420 },
  par: 140,
  brushes: ['pen', 'marker'],
  time: 120,
  bounds: { left: -2, right: 35, bottom: PIT.floor - 1, top: 14 },
  solids: [
    yard([[HOUSE.left, CELLAR.floor], [PIT.left, CELLAR.floor], [PIT.left, PIT.floor], [PIT.right, PIT.floor], [PIT.right, CELLAR.floor], [HOUSE.right, CELLAR.floor]], 22),
    glued(STAIRS, CELLAR.ceiling, HOUSE.right, 0),
    { ...glued(HOUSE.left, CELLAR.ceiling - 0.6, 2.6, CELLAR.ceiling), color: WOOD },
    { ...glued(CHUTE, ATTIC - 0.6, HATCH.left, ATTIC), color: WOOD },
    { ...glued(HATCH.right, ATTIC - 0.6, HOUSE.right, ATTIC), color: WOOD },
  ],
  gates: [
    { x: 9.5, y: CELLAR.floor, h: 3.5, lock: 'red' },
    { x: 25.5, y: CELLAR.floor, h: 3.5, lock: 'blue' },
  ],
  keys: [{ x: 5, y: ATTIC + 1, lock: 'red' }, { x: 31.8, y: ATTIC + 1, lock: 'blue' }],
  bookmarks: [{ x: 7.4, y: CELLAR.floor }],
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  clouds: clouds([[5, 10.6, 1.2], [18.5, 11.6, 1.4], [30, 10.8, 1.1]]),
};
