import { STONE, WOOD } from '../art/palette.js';
import { clouds, glued, yard } from './shapes.js';

const WIDE = 30;
const THICK = 0.7;
const FIRST = 5.5; // how high the floors are
const SECOND = 11.5;
const DIP = { left: 0, right: 5, floor: -2 };
const STAIRS = 12.5; // where the first floor starts
const DOOR = { x: 20.2, h: 2.2 };
const HATCH = { left: 24, right: 28.4 };
const ATTIC = { right: 4.5, y: SECOND + 2.4 };
const SKY = 26;

const floor = (left, right, y) => glued(left, y - THICK, right, y);
const wood = (x, y, w, h, density) => ({ x, y, w, h, density, color: WOOD, burns: true });

/**
 * An old school with an apple on every floor and the basket downstairs. The way up goes through a door and a hatch
 * of wood, and the apples go back down the same way. There is nothing to erase walls with, and nothing to fly with.
 */
export const oldSchool = {
  id: 'old-school',
  name: 'Old School',
  hint: ['There is an apple on every floor, and the basket is downstairs. The way out is all the way up.', 'Draw a slope up to the first floor. Burn the door and the hatch with ropes from the fire, and then put the fire out. Roll the apples down your slopes.'],
  spawn: { x: 9, y: 0.85 },
  exit: { x: 14, y: SECOND },
  ink: { black: 210, glue: 30, watercolor: 18 },
  par: 70,
  brushes: ['fineTip', 'pen', 'marker'],
  time: 300,
  bounds: { left: -1.5, right: WIDE + 1.5, bottom: -3, top: 20 },
  fires: [{ x: 17, y: FIRST, w: 2 }],
  solids: [
    yard([[0, DIP.floor], [DIP.right, DIP.floor], [DIP.right, 0], [WIDE, 0]], SKY),
    floor(STAIRS, WIDE, FIRST),
    floor(0, HATCH.left, SECOND),
    { color: STONE, superglue: true, points: [[HATCH.right, SECOND - THICK], [WIDE, SECOND - THICK], [WIDE, SECOND + 0.9], [HATCH.right, SECOND]].map(([x, y]) => ({ x, y })) }, // sloping, so that no apple stays there
    // The attic slopes up to the wall, so that there is always room to get behind the apple.
    { color: STONE, superglue: true, points: [[0, -0.5], [ATTIC.right, -0.5], [ATTIC.right, 0], [1.8, 0], [0, 1.3]].map(([x, y]) => ({ x, y: ATTIC.y + y })) },
    // The wall over the door, and the lips that the hatch lies on.
    glued(DOOR.x - 0.5, FIRST + DOOR.h + 0.1, DOOR.x + 0.5, SECOND - THICK),
    glued(HATCH.left, SECOND - THICK - 0.35, HATCH.left + 0.3, SECOND - THICK),
    glued(HATCH.right - 0.3, SECOND - THICK - 0.35, HATCH.right, SECOND - THICK),
  ],
  blocks: [
    wood(DOOR.x, FIRST + DOOR.h / 2 + 0.02, 1, DOOR.h, 160),
    wood((HATCH.left + HATCH.right) / 2, SECOND - THICK / 2 + 0.02, HATCH.right - HATCH.left - 0.1, THICK, 60),
  ],
  apples: [
    { x: 22.4, y: FIRST + 0.5, r: 0.5 },
    { x: 26.2, y: SECOND + 0.55, r: 0.5 },
    { x: 2.6, y: ATTIC.y + 0.5, r: 0.5 },
  ],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.floor, w: 4.8, h: 2 },
  bookmarks: [{ x: 13.9, y: FIRST }, { x: 22.5, y: SECOND }],
  clouds: clouds([[7, 8.2, 1], [18, 15.6, 1.3], [26, 17, 1]]),
};
