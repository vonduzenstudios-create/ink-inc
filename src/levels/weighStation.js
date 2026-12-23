import { WOOD } from '../art/palette.js';
import { clouds, glued, thornsOn, yard } from './shapes.js';

const GATE = 5.5;
const DRY = 11;
const WET = 18.5;
const PIT = { left: 28, right: 33, floor: -5 };
const SLOT = { from: 14.4, w: 1.4, deep: 0.3 }; // the ground is lower from the scale to past the pit, so that a line lies flush there
const CLIFF = 45;
const TOP = 6;
const CRATE = 2.1;
const STEP = { x: 50, h: 0.35 }; // room to get behind the crate, however far it was pushed

/**
 * One gate with two scales, which both have to be down at the same time. One takes something heavy that is drawn. The other is under
 * coffee, so it takes the crate, which stands on a cliff at the other end of the page with a pit in between.
 */
export const weighStation = {
  id: 'weigh-station',
  name: 'Weigh Station',
  hint: ['Two scales for one gate, and both have to be down. One is under coffee, but there is a crate somewhere to the right.', 'Draw a ramp up the cliff and push the crate off it. Bridge the pit with the marker, and push the crate over that to the scale in the coffee. A big filled box goes on the other scale.'],
  spawn: { x: 23.5, y: 0.55 },
  exit: { x: 1.8, y: 0 },
  ink: { black: 450 },
  par: 150,
  brushes: ['pen', 'marker'],
  time: 150,
  bounds: { left: -2, right: 55, bottom: PIT.floor - 1, top: 13 },
  solids: [
    yard([
      [-1, 0], [SLOT.from, 0], [SLOT.from, -SLOT.deep], [PIT.left, -SLOT.deep], [PIT.left, PIT.floor],
      [PIT.right, PIT.floor], [PIT.right, -SLOT.deep], [PIT.right + SLOT.w, -SLOT.deep], [PIT.right + SLOT.w, 0], [CLIFF, 0], [CLIFF, TOP], [STEP.x, TOP], [STEP.x, TOP + STEP.h], [54, TOP + STEP.h],
    ], 22),
    glued(GATE - 0.9, 2.8, GATE + 0.9, 22),
  ],
  gates: [{ x: GATE, y: 0, h: 2.8, lock: 'red' }],
  scales: [
    { x: DRY, y: 0, w: 3.4, needs: 200, lock: 'red', wire: [[DRY - 1.9, -0.65], [GATE, -0.65], [GATE, -0.1]] },
    { x: WET, y: -SLOT.deep, w: 3, needs: 50, lock: 'red', wire: [[WET - 1.8, -0.65], [DRY + 1.9, -0.65]] },
  ],
  crates: [{ x: 48.4, y: TOP + CRATE / 2, size: CRATE, density: 14, color: WOOD }],
  stains: [{ x: WET - 2.6, y: -0.7, w: 5.2, h: 9 }],
  thorns: [thornsOn(PIT.left, PIT.right, PIT.floor)],
  clouds: clouds([[10, 8.6, 1.2], [26, 9.6, 1.3], [38, 8.4, 1.1], [50, 10.6, 1.2]]),
};
