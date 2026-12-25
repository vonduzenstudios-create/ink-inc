import { bed } from '../land.js';
import { yard } from '../shapes.js';
import { PLASTER, SLATE, chimney, eve, present, wall, windows } from './houses.js';

const ROOF = 5;
const FLUE = { x: 10, w: 2.4, top: ROOF };
const ROOM = { left: 4, right: 19, floor: -1.5, top: 4.2 };
const RIGHT = 27;
const ALLEY = { left: 19.7, right: 23, floor: -6 };

/** Somebody left the fire on. The warm air holds up whatever is thrown down the chimney, until the fire is out. */
export const warmWelcome = {
  id: 'warm-welcome',
  name: 'Warm Welcome',
  hint: ['Somebody forgot to put out the fire, and warm air rises. Watch what happens to a present over that chimney.', 'Push the present over the chimney, where the warm air holds it up. Then paint water on the fire until it is out, and the present comes down.'],
  spawn: { x: 1.5, y: ROOF + 0.85 },
  exit: { x: 25.2, y: ROOF },
  ink: { watercolor: 12 },
  par: 4,
  brushes: [],
  time: 45,
  holiday: eve([3, 15.5]),
  bounds: { left: -2, right: RIGHT + 1, bottom: ALLEY.floor - 1, top: 18 },
  fires: [{ x: FLUE.x + FLUE.w / 2, y: ROOM.floor + 0.02, w: 1.5 }],
  drafts: [{ x: FLUE.x, y: ROOM.floor, w: FLUE.w, h: FLUE.top - ROOM.floor, speed: 24, fire: 0, over: 5 }],
  solids: [
    { ...yard([[-1, ROOM.floor], [ALLEY.left, ROOM.floor], [ALLEY.left, ALLEY.floor], [ALLEY.right, ALLEY.floor], [ALLEY.right, ROOF], [RIGHT, ROOF]], 26), color: PLASTER },
    wall(-1, ROOM.top, FLUE.x, ROOF, SLATE),
    wall(FLUE.x + FLUE.w, ROOM.top, ALLEY.left, ROOF, SLATE),
    wall(ALLEY.left - 0.7, ROOM.floor, ALLEY.left, ROOF, SLATE),
    ...chimney(FLUE.x, FLUE.w, 1.2, FLUE.top, { back: 1.3 }),
  ],
  apples: [present(4.5, ROOF, 1)],
  basket: { x: FLUE.x + FLUE.w / 2, y: ROOM.floor, w: 2.6, h: 1.6, sack: true },
  windows: windows([1, 16.6], [1.6]),
  rooms: [{ x: -1, y: ROOM.floor, w: ALLEY.left + 1, h: ROOM.top - ROOM.floor }],
  trees: [{ x: 5.6, y: ROOM.floor, h: 5 }],
  thorns: [bed(ALLEY.left, ALLEY.right, ALLEY.floor)],
};
