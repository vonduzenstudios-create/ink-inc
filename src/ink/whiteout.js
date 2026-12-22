import { emit } from '../core/events.js';
import { dist, pathLength, simplify } from './geometry.js';
import { WhiteoutArt } from './whiteoutArt.js';

const MIN_STEP = 0.04; // metres the brush moves before the stroke grows
const DETAIL = 0.02; // metres that a finished stroke may stray from the mouse
const LEAST = 0.02; // square metres; a stroke that would erase less than this doesn't count

/**
 * Correction fluid. It is brushed over the ground, and erases it when the button is let go. It
 * only takes fluid for the ground that it really erases, so brushing past a wall costs nothing.
 *
 * @param getGround gives the level's ground, see core/ground.js
 */
export const whiteout = (getGround) => (kit) => new Whiteout(kit, getGround);

class Whiteout {
  #kit;
  #getGround;
  #stroke = null; // { points, art, had, changed, isOut }
  #patches = []; // the art of what has been erased

  constructor(kit, getGround) {
    this.#kit = kit;
    this.#getGround = getGround;
  }

  press(at) {
    const { ink, reserves, scene } = this.#kit;
    const had = reserves.left[ink.id];
    if (had * ink.cost < LEAST) return false;
    const art = new WhiteoutArt(ink.width);
    scene.add(art.group);
    this.#stroke = { points: [at], art, had, changed: true, isOut: false };
    this.hold();
    return true;
  }

  move(to) {
    const stroke = this.#stroke;
    if (!stroke || stroke.isOut || dist(stroke.points.at(-1), to) < MIN_STEP) return;
    stroke.points.push(to);
    stroke.changed = true;
  }

  /** Show the stroke so far, and what it takes. */
  hold() {
    const stroke = this.#stroke;
    if (!stroke?.changed) return;
    stroke.changed = false;
    if (this.#costOf(stroke.points) > stroke.had) this.#cutShort(stroke);
    this.#charge(stroke.points);
    stroke.art.set(simplify(stroke.points, DETAIL / 2));
  }

  release() {
    const stroke = this.#stroke;
    if (!stroke) return;
    stroke.changed = true; // loose pieces may have moved under it
    this.hold();
    this.#stroke = null;
    const { ink, reserves, drawing } = this.#kit;
    // Rounded like a replay saves it, so that a replay erases exactly the same.
    const points = simplify(stroke.points, DETAIL).map(({ x, y }) => ({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }));
    const cost = this.#costOf(points);
    reserves.left[ink.id] = stroke.had;
    if (cost < LEAST * ink.cost) {
      // It doesn't stick to bare paper, or to ground that is permanent.
      for (const p of points) drawing.bits.spray(p, ink.core, 3, 2);
      stroke.art.dispose();
      return;
    }
    reserves.take(ink, cost);
    stroke.art.set(points);
    stroke.art.lift(false);
    stroke.art.group.position.z += this.#patches.length * 1e-4;
    this.#patches.push(stroke.art);
    emit('paint', { points, ink });
    this.#getGround().erase(points, ink.width);
  }

  render(alpha, realDt) {
    for (const art of this.#patches) art.dry(realDt);
  }

  /** Returns a function that takes away the fluid that was brushed on since. The ground puts itself back. */
  save() {
    const count = this.#patches.length;
    return () => {
      for (const art of this.#patches.splice(count)) art.dispose();
    };
  }

  reset() {
    this.#stroke?.art.dispose();
    this.#stroke = null;
    for (const art of this.#patches) art.dispose();
    this.#patches = [];
  }

  #costOf(points) {
    const { ink } = this.#kit;
    return this.#getGround().sizeUnder(simplify(points, DETAIL / 2), ink.width) * ink.cost;
  }

  #charge(points) {
    const { ink, reserves } = this.#kit;
    reserves.left[ink.id] = this.#stroke.had;
    reserves.take(ink, this.#costOf(points));
  }

  /** The bottle is empty: end the stroke where it ran out. */
  #cutShort(stroke) {
    let [low, high] = [0, pathLength(stroke.points)];
    for (let i = 0; i < 12; i++) {
      const middle = (low + high) / 2;
      if (this.#costOf(startOf(stroke.points, middle)) > stroke.had) high = middle;
      else low = middle;
    }
    stroke.points = startOf(stroke.points, low);
    stroke.isOut = true;
  }
}

/** The first part of a path, up to this many metres. */
export function startOf(points, metres) {
  const out = [points[0]];
  let left = metres;
  for (let i = 1; i < points.length && left > 0; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const t = Math.min(1, left / (dist(a, b) || 1));
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    left -= dist(a, b);
  }
  return out;
}
