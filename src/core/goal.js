/*
 * What it takes to unlock the exit. It has no physics or artwork, so the score server can use it too.
 */

/** Whether an apple with its middle at a point lies in a basket. (x, y) is the middle of the basket's floor. */
export function isInBasket({ x, y, w, h }, at) {
  return Math.abs(at.x - x) < w / 2 && at.y > y && at.y < y + h;
}

/** Where a level's apples are in its list of things that can move, which starts with its blocks, crates and boulders. */
export function appleIndexes({ blocks = [], crates = [], boulders = [], apples = [] }) {
  const before = blocks.length + crates.length + boulders.length;
  return apples.map((_, i) => before + i);
}
