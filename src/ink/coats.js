import { dist } from './geometry.js';
import { nearestOn } from './parts.js';

/*
 * How thick glue lies. One pass of the brush leaves one coat. Going over it again, or holding the
 * brush still on it, makes that same glue thicker, up to MOST_COATS.
 * This has no three.js or physics, so that replays can lay the same coats.
 */
export const MOST_COATS = 3;
export const COAT_STEP = 0.05; // metres between the points of a bead

const ON_TOP = 0.3; // share of the width of the brush. Closer than this to the middle of a bead it goes over that
const AROUND = 0.14; // metres of a bead on each side of the brush that get thicker

/** Glue along a path. Each point has the units of glue in its first coat, and how many coats there are. */
export class Coats {
  points = [];
  firsts = [];
  coats = [];

  extend({ x, y }, units) {
    this.points.push({ x, y });
    this.firsts.push(units);
    this.coats.push(1);
  }

  get units() {
    return this.firsts.reduce((sum, first, i) => sum + first * this.coats[i], 0);
  }

  /** The nearest place on the first `count` points. */
  nearest(p, count = this.points.length) {
    const points = this.points.slice(0, count);
    return points.length > 1 ? nearestOn({ points, closed: false }, p) : { d: dist(p, points[0]), at: points[0], i: 0 };
  }

  /** The points that a brush at p makes thicker. */
  #under(p) {
    const { at, i } = this.nearest(p);
    const near = this.points.flatMap((q, k) => (dist(q, at) <= AROUND ? [k] : []));
    return near.some((k) => this.firsts[k]) ? near : [i];
  }

  /** Units of glue in one coat under a brush at p. */
  coatAt(p) {
    return this.#under(p).reduce((sum, k) => sum + this.firsts[k], 0);
  }

  isFullAt(p) {
    return this.#under(p).every((k) => this.coats[k] > MOST_COATS - 0.01);
  }

  /** Lay up to this many units on it at p. Returns how many there was room for. */
  thicken(p, units) {
    const under = this.#under(p);
    let left = units;
    while (left > 1e-9) {
      const open = under.filter((k) => this.firsts[k] && this.coats[k] < MOST_COATS - 1e-9);
      if (!open.length) break;
      const coat = open.reduce((sum, k) => sum + this.firsts[k], 0);
      const more = Math.min(left / coat, ...open.map((k) => MOST_COATS - this.coats[k]));
      for (const k of open) this.coats[k] += more;
      left -= more * coat;
    }
    // The place where a bead goes on from another has no glue of its own, but looks as thick.
    for (const k of under) if (!this.firsts[k]) this.coats[k] = Math.max(...under.map((j) => this.coats[j]));
    return units - left;
  }
}

/**
 * The glue that a brush at p goes over, or null.
 * @param newest what is being laid now, if anything. Its last bit, right behind the brush, doesn't count
 */
export function glueUnder(beads, p, width, newest = null) {
  let best = null;
  let least = width * ON_TOP;
  for (const bead of beads) {
    const count = bead.points.length - (bead === newest ? Math.ceil(width / 2 / COAT_STEP) + 1 : 0);
    if (count < 1) continue;
    const { d } = bead.nearest(p, count);
    if (d < least) [least, best] = [d, bead];
  }
  return best;
}
