import { clouds } from '../shapes.js';
import { coast, gem, hull, plank } from './shore.js';

const SEA = -0.8;
const BED = -15;
const DECK = { top: -9.9, under: -10.4 };
const ROOF = { top: -5, under: -5.5 };
const WAY_IN = { left: 17, right: 19.6 };
const HATCHES = [{ left: 20.6, right: 22.6 }, { left: 34.6, right: 36.8 }];
const DIP = { left: 16, right: 20.6, y: BED - 1.4 };
const BOX = { left: 26, right: 28.4 };

/** A sunken ship with four rooms, two gates and two jewels. It takes going back and forth between them. */
export const shipwreck = {
  id: 'shipwreck',
  name: 'Shipwreck',
  hint: ['She sank with two jewels on board. The chest is still in the hold, behind a gate or two.', 'Erase the purple wall upstairs for the blue key. It opens the way to the red one, and that to the jewels. Push both back to the chest.'],
  spawn: { x: 1.2, y: 0.85 },
  exit: { x: 53, y: 0 },
  ink: { whiteout: 15 },
  par: 5,
  brushes: [],
  time: 150,
  theme: { name: 'ocean', sun: { x: 28, y: 4.2, r: 1.2 }, palms: [{ x: 7.4, y: 0, h: 4.2, lean: -0.7 }, { x: 55.4, y: 0, h: 4.6, lean: -0.8 }], wreck: { x: 14.6, y: BED, w: 26.8, h: 9.5 } },
  bounds: { left: -2, right: 58, bottom: BED - 2.5, top: 7 },
  helmets: [{ x: 5, y: 1.2 }],
  water: [{ x: 8, y: SEA, w: 41, full: true }],
  solids: [
    { ...coast([[-1, 0], [9, 0], [9, -4], [12, BED], [DIP.left, BED], [DIP.left, DIP.y], [DIP.right, DIP.y], [DIP.right, BED], [45, BED], [48, -4], [48, 0], [57, 0]], 20), permanent: true },
    hull(14, BED - 0.2, 14.6, ROOF.top),
    hull(41.4, BED - 0.2, 42, ROOF.top),
    hull(14.6, ROOF.under, WAY_IN.left, ROOF.top),
    hull(WAY_IN.right, ROOF.under, 41.4, ROOF.top),
    hull(14.6, DECK.under, HATCHES[0].left, DECK.top),
    hull(HATCHES[0].right, DECK.under, HATCHES[1].left, DECK.top),
    hull(HATCHES[1].right, DECK.under, 41.4, DECK.top),
    plank(28, DECK.top, 28.6, ROOF.under),
    // The box around the red key.
    plank(BOX.left, -12.5, BOX.left + 0.5, DECK.under),
    plank(BOX.right - 0.5, -12.5, BOX.right, DECK.under),
    plank(BOX.left, -13, BOX.right, -12.5),
  ],
  gates: [{ x: 23.4, y: BED, w: 0.7, h: BED * -1 + DECK.under, lock: 'blue' }, { x: 31.6, y: BED, w: 0.7, h: BED * -1 + DECK.under, lock: 'red' }],
  keys: [{ x: 32, y: DECK.top + 1.2, lock: 'blue' }, { x: (BOX.left + BOX.right) / 2, y: -11.5, lock: 'red' }],
  apples: [gem(37.4, BED, 0), gem(38.8, DECK.top, 2)],
  basket: { x: (DIP.left + DIP.right) / 2, y: DIP.y, w: 3.8, h: 1.4, chest: true },
  clouds: clouds([[3, 4.6, 1], [20, 4.4, 1.2], [36, 5, 1.1], [53, 4.8, 1]]),
};
