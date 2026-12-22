import * as THREE from 'three';
import { page } from '../art/page.js';
import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { InkStrokes } from '../player/inkStrokes.js';

const GRAVITY = 20;
const LIFE = 1.6; // seconds; those that hit nothing by then are gone
const STREAK = 0.035; // seconds of flight that a drop's tail is long
const DRAG = 0.6;

/** Drops of ink that fly, leave tails, and splat where they hit the ground. */
export class Drops {
  #drops = [];
  #strokes = new InkStrokes({ capacity: 7000 });

  constructor(root, solids, depth = 3.2) {
    this.solids = solids;
    this.#strokes.mesh.position.z = depth;
    root.add(this.#strokes.mesh);
  }

  /** `stains` is false for drops too small to leave a mark. */
  add(x, y, vx, vy, { size, color = INK, stains = true }) {
    this.#drops.push({ x, y, vx, vy, size, color: new THREE.Color(color), hex: color, stains, age: 0 });
  }

  get count() {
    return this.#drops.length;
  }

  update(dt) {
    this.#drops = this.#drops.filter((drop) => this.#move(drop, dt));
    this.#strokes.begin();
    for (const { x, y, vx, vy, size, color, age } of this.#drops) {
      const tail = Math.min(STREAK, age);
      const from = { x: x - vx * tail, y: y - vy * tail };
      const middle = { x: x - vx * tail * 0.4, y: y - vy * tail * 0.4 };
      this.#strokes.line([from, middle, { x, y }], (t) => size * (0.15 + 0.85 * t), color);
    }
    this.#strokes.end();
  }

  #move(drop, dt) {
    const from = { x: drop.x, y: drop.y };
    drop.age += dt;
    drop.vx += page.down.value.x * GRAVITY * dt;
    drop.vy += page.down.value.y * GRAVITY * dt;
    const slow = Math.exp(-DRAG * dt);
    drop.vx *= slow;
    drop.vy *= slow;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    const at = crossing(from, drop, this.solids);
    if (at && drop.stains) emit('splat', { ...at, size: drop.size * (3 + Math.random() * 3), color: drop.hex });
    return !at && drop.age < LIFE;
  }

  dispose() {
    this.#strokes.dispose();
  }
}

/** Where a step first goes through an outline from outside, or null. Outlines run counter-clockwise. */
export function crossing(from, to, solids) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let first = Infinity;
  for (const { points } of solids) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const across = dx * ey - dy * ex;
      if (across >= 0) continue; // along it, or on the way out
      const t = ((a.x - from.x) * ey - (a.y - from.y) * ex) / across;
      const s = ((a.x - from.x) * dy - (a.y - from.y) * dx) / across;
      if (t >= 0 && t <= 1 && s >= 0 && s <= 1) first = Math.min(first, t);
    }
  }
  return first <= 1 ? { x: from.x + dx * first, y: from.y + dy * first } : null;
}

/** How steep the ground is under a place, or 0 if there is none close by, such as on a drawing. */
export function slopeUnder({ x, y }, solids) {
  const reach = 0.25;
  const [left, right] = [-reach, reach].map((off) => crossing({ x: x + off, y: y + 0.4 }, { x: x + off, y: y - 0.4 }, solids));
  return left && right ? Math.atan2(right.y - left.y, 2 * reach) : 0;
}
