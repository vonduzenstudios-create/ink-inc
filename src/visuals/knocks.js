import { page } from '../art/page.js';

const MIN_SPEED = 4.5; // metres per second lost in one step to count as a knock
const RISE = 0.18; // seconds for the colour to spread
const FADE = 3.5; // seconds for it to settle back

/** Notices things hitting each other, and makes the paper's colour spread there. */
export class Knocks {
  #speeds = new Map();
  #marks = page.impacts.value.map(() => ({ x: 0, y: 0, strength: 0, age: Infinity }));

  /** The physics world being watched. */
  world = null;

  /** Compare every moving body with a step ago. Calls onHit({x, y, speed}) for each knock. */
  watch(ignoredBody, onHit) {
    const speeds = new Map();
    this.world.forEachRigidBody((body) => {
      if (!body.isDynamic() || !body.isEnabled() || body.isSleeping() || body.handle === ignoredBody?.handle) return;
      const v = body.linvel();
      const before = this.#speeds.get(body.handle);
      speeds.set(body.handle, v);
      if (!before) return;
      const lost = Math.hypot(v.x - before.x, v.y - before.y);
      if (lost < MIN_SPEED || Math.hypot(before.x, before.y) < MIN_SPEED) return;
      const at = this.#touching(body);
      if (at) onHit({ ...at, speed: lost * Math.min(1, 0.4 + body.mass() / 40) });
    });
    this.#speeds = speeds;
  }

  #touching(body) {
    let found = null;
    for (let i = 0; i < body.numColliders() && !found; i++) {
      const collider = body.collider(i);
      this.world.contactPairsWith(collider, (other) => {
        if (found) return;
        this.world.contactPair(collider, other, (manifold) => {
          if (manifold.numSolverContacts() > 0) found ??= manifold.solverContactPoint(0);
        });
      });
    }
    return found && { x: found.x, y: found.y };
  }

  /** Spread colour around a point. strength is about 0 to 1. */
  spread(x, y, strength) {
    const oldest = this.#marks.reduce((a, b) => (b.age > a.age ? b : a));
    Object.assign(oldest, { x, y, strength, age: 0 });
  }

  update(dt) {
    this.#marks.forEach((mark, i) => {
      mark.age += dt;
      const settle = Math.max(0, 1 - Math.max(0, mark.age - RISE) / FADE);
      const now = mark.strength * Math.min(1, mark.age / RISE) * settle * settle;
      page.impacts.value[i].set(mark.x, mark.y, now);
    });
  }

  clear() {
    this.#speeds.clear();
    for (const mark of this.#marks) Object.assign(mark, { strength: 0, age: Infinity });
  }
}
