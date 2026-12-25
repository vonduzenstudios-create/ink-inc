import { STONE } from '../art/palette.js';
import { glued, yard } from './shapes.js';
import { heap } from './toys.js';

const R = 9;
const MIDDLE = { x: 9, y: R };
const LEFT = { y: 7, far: -5.4, pit: 4 }; // the snow that comes into the hall falls into the pit at its end
const RIGHT = { y: 7, far: 21.6, rise: 1.5 };
const TOP = 18.5;
const SNOW = [0xffffff, 0xeaf3fb, 0xd9eaf7];

/** The x of the glass at a height, on the left or on the right of the middle. */
const glass = (y, side) => MIDDLE.x + side * Math.sqrt(R * R - (y - MIDDLE.y) ** 2);
const from = Math.atan2(LEFT.y - MIDDLE.y, glass(LEFT.y, -1) - MIDDLE.x) + Math.PI * 2;
const to = Math.atan2(RIGHT.y - MIDDLE.y, glass(RIGHT.y, 1) - MIDDLE.x) + Math.PI * 2;
const bowl = Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40).map((t) => [MIDDLE.x + Math.cos(t) * R, MIDDLE.y + Math.sin(t) * R]);

/** The page is a snow globe. Tipped, the snow heaps up on one side, and carries the player up to the shelf there. */
export const snowGlobe = {
  id: 'snow-globe',
  name: 'Snow Globe',
  hint: ['You are in a snow globe, the glass is steep, and there is nothing to draw with. What does one do with a snow globe?', 'Hold E until the snow lies on the right, keep holding, and climb up on it to the key. Then do the same with Q on the left.'],
  spawn: { x: MIDDLE.x, y: 0.9 },
  exit: { x: LEFT.far + 1.4, y: LEFT.y + 1 },
  ink: {},
  par: 1,
  brushes: [],
  tilt: { max: 40 },
  time: 60,
  bounds: { left: LEFT.far - LEFT.pit - 1, right: RIGHT.far + 1, bottom: -1.2, top: TOP + 0.5 },
  holiday: { snow: 0.6 },
  trees: [{ x: MIDDLE.x, y: 0.1, h: 11 }],
  solids: [
    yard([[LEFT.far - LEFT.pit, LEFT.y - 1.6], [LEFT.far, LEFT.y - 1.6], [LEFT.far, LEFT.y + 1], [LEFT.far + 4, LEFT.y + 1], ...bowl, [RIGHT.far, RIGHT.y + RIGHT.rise]], 26),
    { color: STONE, superglue: true, points: [[LEFT.far - LEFT.pit, TOP], [RIGHT.far, TOP], [RIGHT.far, 26], [LEFT.far - LEFT.pit, 26]].map(([x, y]) => ({ x, y })) },
    glued(LEFT.far - LEFT.pit, LEFT.y + 3.8, LEFT.far + 4, TOP),
  ],
  gates: [{ x: LEFT.far + 3.4, y: LEFT.y + 1, h: 2.8, lock: 'red' }],
  keys: [{ x: RIGHT.far - 1.6, y: RIGHT.y + 2.2, lock: 'red' }],
  balls: heap(3.6, 5.5, 11, 3, 0.48, SNOW).map((ball) => ({ ...ball, density: 8 })),
};
