import { baubles, branch, room } from './indoors.js';

const TOP = 9;
const BRANCH = { left: 9.5, right: 23.2 };

/** Three ornaments on a branch, and a frame below it in which they have to hang. Each needs a rope before it goes over the edge. */
export const hangInThere = {
  id: 'hang-in-there',
  name: 'Hang in There',
  hint: ['Ornaments don’t belong on a branch, they hang from it. All three have to hang inside the dotted frame.', 'Tie a rope to an ornament and to the end of the branch, about twice as long as you are tall. Then push it off. Do the same with the others.'],
  spawn: { x: 19.4, y: TOP + 0.85 },
  exit: { x: 16, y: 0 },
  ink: { black: 45 },
  par: 14,
  brushes: ['fineTip'],
  time: 120,
  bounds: { left: -2, right: 34, bottom: -2, top: 18 },
  holiday: { indoors: true },
  solids: [room([[-1, 0], [33, 0]], 26, -8), branch(BRANCH.left, BRANCH.right, TOP)],
  apples: baubles([[11.6, TOP], [18, TOP], [20.8, TOP]], 0.45),
  basket: { x: 16, y: 2, w: 19, h: 5.6, hang: true },
  trees: [{ x: 16, y: 0, h: 16.5 }],
};
