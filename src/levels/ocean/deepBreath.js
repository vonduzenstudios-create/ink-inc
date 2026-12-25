import { clouds } from '../shapes.js';
import { coast, gem, reef } from './shore.js';

const SEA = -0.8;
const PIT = { left: 20.4, right: 24.8, y: -8.4 };
const DIP = { left: 28.4, right: 31.8, y: -7.7 };
const SHELF = { left: 13.6, right: 17.4, y: -3 };

/** With a diving helmet the sea is a place to walk and swim in. Three jewels belong in the chest at the bottom. */
export const deepBreath = {
  id: 'deep-breath',
  name: 'Deep Breath',
  hint: ['Water is no trouble at all with the right hat. Three jewels lie down there, and so does their chest.', 'With the diving helmet, hold jump to swim up. Push the jewels into their chest. If one is stuck in the hole, get behind it, or draw it a ramp.'],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 46, y: 0 },
  ink: { black: 45 },
  par: 12,
  brushes: ['pen'],
  time: 110,
  theme: { name: 'ocean', sun: { x: 26, y: 4, r: 1.3 }, palms: [{ x: 8, y: 0, h: 4.4, lean: -0.7 }, { x: 48, y: 0, h: 4.8, lean: -0.8 }] },
  bounds: { left: -2, right: 51, bottom: -10, top: 7 },
  helmets: [{ x: 5.5, y: 1.2 }],
  water: [{ x: 9, y: SEA, w: 33 }],
  solids: [
    coast([[-1, 0], [10, 0], [10, -4.8], [14, -5.4], [PIT.left, -7], [PIT.left, PIT.y], [PIT.right, PIT.y], [PIT.right, -7], [DIP.left, -6.5], [DIP.left, DIP.y], [DIP.right, DIP.y], [DIP.right + 2.6, -6.4], [36, -5.2], [39, -5.2], [41, -4.2], [41, 0], [50, 0]], 20),
    reef(SHELF.left, SHELF.y - 0.7, SHELF.right, SHELF.y),
  ],
  apples: [gem(15.2, SHELF.y, 0), gem(DIP.right - 0.8, DIP.y, 1), gem(37.6, -5.2, 2)],
  basket: { x: (PIT.left + PIT.right) / 2, y: PIT.y, w: 3.6, h: 1.4, chest: true },
  clouds: clouds([[3, 4.6, 1], [18, 4.4, 1.2], [33, 5, 1.1], [46, 4.8, 1]]),
};
