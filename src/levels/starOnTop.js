import { branch, GOLD, room, stuck } from './indoors.js';

const ROOF = 25;

/** The last ornament belongs at the very top. It goes up on a balloon, around two branches, while the page is tipped to steer. */
export const starOnTop = {
  id: 'star-on-top',
  name: 'Star on Top',
  hint: ['The golden ornament belongs in the frame at the top of the tree. You can’t climb that, but a balloon can fly.', 'Tie a circle to the ornament and fill it with helium. Balloons drift to the high side of a tipped page, so steer it around the branches with E and Q.'],
  spawn: { x: 3, y: 0.85 },
  exit: { x: 27, y: 0 },
  ink: { black: 45, helium: 30 },
  par: 26,
  brushes: ['fineTip', 'pen'],
  time: 135,
  tilt: true,
  bounds: { left: -2, right: 32, bottom: -2, top: ROOF + 1 },
  holiday: { indoors: true },
  solids: [
    room([[-1, 0], [11, 0], [11.6, -0.25], [12.2, 0], [31, 0]], 34, -8),
    branch(8.4, 24, 8),
    branch(-1, 12.4, 13.6),
    stuck(-1, ROOF - 0.8, 31, ROOF),
  ],
  apples: [{ x: 11.6, y: 0.31, r: 0.5, bauble: true, color: GOLD }],
  basket: { x: 16, y: 15.6, w: 7, h: 6.6, hang: true },
  trees: [{ x: 16, y: 0, h: 18 }],
};
