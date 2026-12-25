import { APPLE } from '../art/palette.js';
import { baubles, branch, room, SUGAR, stuck } from './indoors.js';

const SHELF = { left: 12.9, y: 9.4 };
const HOOK = { left: 9.6, right: 11.4, y: 12.4 };

/** A rope over a bar of candy, an ornament on one end and a weight on the other. Whoever holds on goes up. */
export const candyCaneLift = {
  id: 'candy-cane-lift',
  name: 'Candy Cane Lift',
  hint: ['The door is far up on that branch. A rope over the red candy bar would make a fine lift, with something heavy on the other end.', 'Tie a rope to the ornament, lead it up over the red bar and down the left side, and draw a circle on its end. Hold on above the ornament, then fill the circle until it lifts you.'],
  spawn: { x: 1.5, y: 0.85 },
  exit: { x: 21, y: SHELF.y },
  ink: { black: 240 },
  par: 90,
  brushes: ['fineTip', 'pen'],
  time: 90,
  bounds: { left: -2, right: 27, bottom: -5, top: 17 },
  holiday: { indoors: true },
  solids: [
    room([[-1, 0], [7.6, 0], [7.6, -4], [10.2, -4], [10.2, 0.4], [10.6, 0.4], [11.2, 0], [11.7, 0], [12.3, -0.25], [12.9, 0], [26, 0]], 25, -11),
    branch(SHELF.left, 27, SHELF.y),
    stuck(HOOK.left, HOOK.y - 0.7, HOOK.right, HOOK.y, APPLE),
  ],
  blocks: [{ x: 23.6, y: SHELF.y + 1.6, w: 0.6, h: 3.2, density: 20, color: SUGAR, candy: true }],
  boulders: baubles([[12.3, -0.2]], 0.55),
  trees: [{ x: 20.5, y: 0, h: 15.5 }],
};
