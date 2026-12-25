import { coast, gem, plank } from './shore.js';

const DECKS = [12, 8.4, 4.8];
const THICK = 0.5;
const SIDE = { left: 3, right: 33 };
const HATCH = 2.2;
const HOLE = { left: 16.6, right: 19.4 };
const HOLD = { left: 28.4, right: 33.2, y: -1.4 };

const deck = (left, right, y) => plank(left, y - THICK, right, y);

/** The hold of a ship in a storm. The page is the ship: it rolls when it is tipped, and so does everything in it. */
export const roughSeas = {
  id: 'rough-seas',
  name: 'Rough Seas',
  hint: ['Below deck in a storm. The treasure rolls around, and the ship rolls with you.', 'Draw a line over the hole in the lowest deck and glue both its ends. Then tip the ship with E, Q and E to roll the jewels down to the chest.'],
  spawn: { x: 5, y: 0.85 },
  exit: { x: 37, y: 0 },
  ink: { black: 36, glue: 9 },
  par: 15,
  brushes: ['pen'],
  tilt: { max: 14 },
  time: 75,
  theme: { name: 'ocean', bare: true, gulls: 0, sky: { amount: 0.8, low: 0x9fb2c4, high: 0x51647f }, hold: { x: -1, y: 0, w: 41, h: 17 }, portholes: [8, 18, 28].flatMap((x) => [{ x, y: 6.6 }, { x: x + 5, y: 10.2 }]), lanterns: [{ x: 10.4, y: 4.3 }, { x: 24.6, y: 4.3 }, { x: 18, y: 16 }, { x: 36.8, y: 7 }] },
  bounds: { left: -2, right: 41, bottom: -4, top: 16 },
  solids: [
    { ...coast([[-1, 0], [HOLD.left, 0], [HOLD.left, HOLD.y], [HOLD.right, HOLD.y], [HOLD.right, 0], [40, 0]], 24), color: 0xb98a55 },
    plank(SIDE.left - THICK, DECKS[2] - THICK, SIDE.left, DECKS[0] + 2.4),
    plank(SIDE.right, 2.1, SIDE.right + THICK, DECKS[0] + 2.4),
    deck(SIDE.left, SIDE.right - HATCH, DECKS[0]),
    deck(SIDE.left + HATCH, SIDE.right, DECKS[1]),
    deck(SIDE.left, HOLE.left, DECKS[2]),
    deck(HOLE.right, SIDE.right - HATCH, DECKS[2]),
  ],
  apples: [gem(8, DECKS[0], 0), gem(10.4, DECKS[0], 1), gem(12.8, DECKS[0], 2)],
  basket: { x: (HOLD.left + HOLD.right) / 2, y: HOLD.y, w: 4.4, h: 1.4, chest: true },
};
