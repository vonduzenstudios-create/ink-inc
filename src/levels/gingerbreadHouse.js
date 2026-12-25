import { GLASS, GINGER, room, stuck } from './indoors.js';

const HOUSE = { left: 9, right: 24, wall: 0.6 };
const FLOORS = [2.9, 5.8]; // the tops of the two upper floors
const THICK = 0.5;
const ROOF = 9;
const CELLAR = { left: 18.6, right: 22.4, floor: -3 };
const ROCK = { x: 20.5, r: 0.85 };
const RED = 28;
const BLUE = 31;
const SKY = 24;

const bread = (left, bottom, right, top) => stuck(left, bottom, right, top, GINGER);

/**
 * A house with no doors, and only correction fluid to eat through it. There is a key in the attic, and a big sugar
 * plum that has to fall all the way down to the scale in the cellar.
 */
export const gingerbreadHouse = {
  id: 'gingerbread-house',
  name: 'Gingerbread House',
  hint: ['No doors, no pens, and a whole house of gingerbread. Nibble a way in and have a look around.', 'Erase holes in the ceilings to climb up to the key. Then erase the floors under the big ornament, one below the other, until it lies on the scale in the cellar.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 35, y: 0 },
  ink: { whiteout: 120 },
  par: 40,
  brushes: [],
  time: 120,
  bounds: { left: -2, right: 40, bottom: CELLAR.floor - 1, top: 15 },
  holiday: { indoors: true },
  solids: [
    room([[-1, 0], [CELLAR.left, 0], [CELLAR.left, CELLAR.floor], [CELLAR.right, CELLAR.floor], [CELLAR.right, 0], [39, 0]], SKY, CELLAR.floor - 7),
    bread(HOUSE.left, 0, HOUSE.left + HOUSE.wall, ROOF),
    bread(HOUSE.right - HOUSE.wall, 0, HOUSE.right, ROOF),
    ...FLOORS.map((y) => bread(HOUSE.left + HOUSE.wall, y - THICK, HOUSE.right - HOUSE.wall, y)),
    bread(15.6, 0, 16.2, FLOORS[0] - THICK),
    bread(17, FLOORS[0], 17.6, FLOORS[1] - THICK),
    bread(CELLAR.left, -THICK, CELLAR.right, 0),
    // The roof, with a chimney.
    { color: 0xd8475b, superglue: true, points: [{ x: HOUSE.left - 1, y: ROOF }, { x: HOUSE.right + 1, y: ROOF }, { x: (HOUSE.left + HOUSE.right) / 2, y: ROOF + 4.4 }] },
    stuck(RED - 0.9, 3, BLUE + 0.9, SKY),
  ],
  boulders: [{ x: ROCK.x, y: FLOORS[1] + ROCK.r, r: ROCK.r, color: GLASS[3], bauble: true }],
  scales: [{ x: ROCK.x, y: CELLAR.floor, w: 3, needs: 180, lock: 'red', wire: [[CELLAR.right + 0.3, CELLAR.floor - 0.65], [RED, CELLAR.floor - 0.65], [RED, -0.1]] }],
  keys: [{ x: 11.4, y: FLOORS[1] + 1, lock: 'blue' }],
  gates: [{ x: RED, y: 0, h: 3, lock: 'red' }, { x: BLUE, y: 0, h: 3, lock: 'blue' }],
};
