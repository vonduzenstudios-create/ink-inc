import { mixOf } from './easter/dye.js';

/*
 * What it takes to unlock the exit. It has no physics or artwork, so the score server can use it too.
 */

/** Whether an apple with its middle at a point lies in a basket. One with a `dye` only takes eggs with that `mix`. (x, y) is the middle of the basket's floor. */
export function isInBasket({ x, y, w, h, dye }, at) {
  return (dye === undefined || mixOf(dye) === at.mix) && Math.abs(at.x - x) < w / 2 && at.y > y && at.y < y + h;
}

/** Every basket of a level: its `basket`, and those in `baskets`. */
export const basketsOf = ({ basket, baskets = [] }) => (basket ? [basket, ...baskets] : baskets);

/**
 * Whether everything is where it belongs, which opens the exit: every apple lies in a basket, and with several
 * baskets none is empty. An apple with `to` only counts in the basket of that number.
 * @param baskets see basketsOf
 * @param apples [{ x, y, to, mix }], where each one is now, and the dye on it
 */
export function isDelivered(baskets, apples) {
  const at = apples.map((apple) => baskets.findIndex((basket, i) => (apple.to ?? i) === i && isInBasket(basket, apple)));
  return at.every((i) => i >= 0) && (baskets.length < 2 || baskets.every((_, i) => at.includes(i)));
}

/** Where a level's apples are in its list of things that can move, which starts with its blocks, crates and boulders. */
export function appleIndexes({ blocks = [], crates = [], boulders = [], apples = [] }) {
  const before = blocks.length + crates.length + boulders.length;
  return apples.map((_, i) => before + i);
}
