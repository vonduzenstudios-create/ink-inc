import { CELL } from './paperFire.js';

const FULL = 40; // flames that are as loud as it gets
const COLUMN = 4; // how many squares of paper are heard as one

/** How loud what burns in view is, from 0 to 1, and where most of it is. */
export function crackleOf({ flames, paper }, { camera, width, height }) {
  const left = camera.position.x - width / 2;
  const top = camera.position.y + height / 2;
  let [sum, sx, sy] = [0, 0, 0];
  const hear = (x, y, loud) => {
    // Less and less past the edge of the view.
    const past = Math.max(0, left - x, x - left - width, y - top, top - height - y);
    const share = loud / (1 + past / 3) ** 2;
    sum += share;
    sx += x * share;
    sy += y * share;
  };
  for (const { x, y, size } of flames) hear(x, y, size);
  if (paper) {
    for (let c = 0; c < paper.cols; c += COLUMN) {
      // The highest square that burns, because fire climbs.
      let i = (paper.rows - 1) * paper.cols + c;
      while (i >= 0 && !paper.glow(i)) i -= paper.cols;
      if (i < 0) continue;
      const { x, y } = paper.placeOf(i);
      hear(x, y, COLUMN * CELL * 2);
    }
  }
  return sum ? { loud: Math.min(1, sum / FULL) ** 0.6, x: sx / sum, y: sy / sum } : null;
}
