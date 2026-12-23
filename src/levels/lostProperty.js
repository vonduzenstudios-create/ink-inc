import { CLOUD, GRASS, STONE, WOOD } from '../art/palette.js';
import { box, land, ramp } from './land.js';

const HOUSE = { front: 13, slot: 14, door: 15.6, niche: 16.6, back: 20, right: 21.4, lintel: 2.4, shelf: 3, post: 11 };
const DOOR = { w: 1.4, h: 5 };
const BASKET = { x: 5.4, y: -2 };
const ATTIC = { x: 34, y: 8.6 };
const END = 43;
const SKY = 26;

/**
 * The basket and the exit are at the start, and the apples are in a locked house: one on the floor and one
 * in the attic. A weight in the niche over the door pulls it open for good. Then climb, and bring both apples back.
 */
export const lostProperty = {
  id: 'lost-property',
  name: 'Lost Property',
  hint: ['The basket and the way out are right here. The two apples are in the house, and its wooden door only goes up.', 'Tie a rope to the top of the door, over the purple wall, with a big filled circle in the room above the doorway. Inside, climb a rope from the beam to the attic. Then push both apples all the way back.'],
  spawn: { x: 9.5, y: 0.85 },
  exit: { x: 1.4, y: 0 },
  ink: { black: 165 },
  par: 55,
  brushes: ['fineTip', 'pen'],
  time: 210,
  bounds: { left: -2, right: END + 1, bottom: -3, top: 16 },
  solids: [
    { color: GRASS, points: land([[-1, 0], [BASKET.x - 1.8, 0], [BASKET.x - 1.8, BASKET.y], [BASKET.x + 1.8, BASKET.y], [BASKET.x + 1.8, 0], [END, 0]], { sky: SKY - 1, bottom: -10 }) },
    { color: STONE, superglue: true, points: box(HOUSE.front, HOUSE.lintel, HOUSE.slot - HOUSE.front, SKY - HOUSE.lintel) },
    {
      color: STONE,
      superglue: true,
      points: [[HOUSE.door, HOUSE.lintel], [HOUSE.right, HOUSE.lintel], [HOUSE.right, SKY], [HOUSE.back, SKY], [HOUSE.back, HOUSE.shelf], [HOUSE.niche, HOUSE.shelf], [HOUSE.niche, HOUSE.post], [HOUSE.door, HOUSE.post]].map(([x, y]) => ({ x, y })),
    },
    { color: STONE, superglue: true, points: box(27.5, 13, 3, 1) },
    { color: STONE, superglue: true, points: box(ATTIC.x, ATTIC.y - 0.8, END + 2 - ATTIC.x, 0.8) },
    // Apples roll back out of these corners.
    ...[0, ATTIC.y].map((y) => ({ color: STONE, superglue: true, points: ramp(END + 0.4, y, -2.4, 1.3) })),
  ],
  blocks: [{ x: (HOUSE.slot + HOUSE.door) / 2, y: DOOR.h / 2, w: DOOR.w, h: DOOR.h, density: 12, color: WOOD }],
  apples: [{ x: 36.5, y: 0.6, r: 0.6 }, { x: 37, y: ATTIC.y + 0.6, r: 0.6 }],
  basket: { x: BASKET.x, y: BASKET.y, w: 3, h: 1.9 },
  clouds: [{ x: 5, y: 8, scale: 1.3 }, { x: 25, y: 9, scale: 1 }].map((c) => ({ ...c, color: CLOUD })),
};
