import { clouds } from '../shapes.js';
import { coast, reef } from './shore.js';

const SEA = -3.4; // the whales make it 1.8 m higher
const DOCK = 8;
const CLIFF = { x: 34, y: 7.4 };
const NEST = { left: 6.6, right: 11.8, y: 6.2 };
const ROCK = { left: 18, right: 21.4, y: 5.2 };

/** Two whales that come up for air. Their spouts are the only way up. */
export const tharSheBlows = {
  id: 'thar-she-blows',
  name: 'Thar She Blows',
  hint: ['There is a key up there, and a door even further up. And there are whales.', 'Stand on the blowhole just before the whale dives. Steer left for the key, erase its box, and go back for a second ride to the right.'],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 44, y: CLIFF.y },
  ink: { whiteout: 12 },
  par: 5,
  brushes: [],
  time: 100,
  theme: { name: 'ocean', sun: { x: 21, y: 13 }, palms: [{ x: 1.4, y: 0, h: 4.8 }, { x: 46, y: CLIFF.y, h: 4.4, lean: -0.8 }], gulls: 4 },
  bounds: { left: -2, right: 48, bottom: -10, top: 17 },
  water: [{ x: DOCK - 1, y: SEA, w: CLIFF.x - DOCK + 2 }],
  whales: [
    { x: 13, y: -0.7, w: 9, deep: 5, up: 5, down: 2, spout: 25, phase: 0 },
    { x: 26.8, y: -0.7, w: 9.6, deep: 5, up: 5, down: 2, spout: 28, phase: 5 },
  ],
  solids: [
    coast([[-1, 0], [DOCK, 0], [DOCK, -9.4], [CLIFF.x, -9.4], [CLIFF.x, CLIFF.y], [47, CLIFF.y]], 28),
    reef(NEST.left, NEST.y - 0.7, NEST.right, NEST.y),
    reef(NEST.left, NEST.y, NEST.left + 0.6, NEST.y + 2.6),
    reef(NEST.left + 1.9, NEST.y, NEST.left + 2.5, NEST.y + 2.6),
    reef(NEST.left, NEST.y + 2.6, NEST.left + 2.5, NEST.y + 3.2),
    reef(ROCK.left, ROCK.y - 0.8, ROCK.right, ROCK.y),
  ],
  keys: [{ x: NEST.left + 1.25, y: NEST.y + 1, lock: 'red' }],
  gates: [{ x: 39, y: CLIFF.y, h: 4, lock: 'red' }],
  clouds: clouds([[3, 12, 1.2], [15, 14, 1.4], [29, 13, 1.2], [42, 14, 1.1]]),
};
