import { page } from '../art/page.js';

const STEEPEST = 20; // degrees that a level tips to, unless it says otherwise
const QUICKNESS = 4; // how fast the page follows the hand, per second. It never swings past where it is going
const LEVEL = 1e-3; // radians; closer to level than this is level
// Tipped paper is slippery. Loose things slide from about 11 degrees on, and wheels still roll.
const SLICK = 0.2;
const DULL = 0.75; // friction when it only just begins to tip
const GRIP_STEP = 0.05; // friction changes in steps of this
const SLIPPERY = 10 * (Math.PI / 180); // the tilt at which it is as slippery as it gets

/** Which way things fall on a page that is tipped by some radians. Positive tips its right side down. */
export const downOf = (angle) => ({ x: Math.sin(angle), y: -Math.cos(angle) });

/** Show the page tipped by some radians. */
export function showTilt(view, angle) {
  view.tip(angle);
  const { x, y } = downOf(angle);
  page.down.value.set(x, y);
}

/** The steepest that a level can be tipped, in radians. Its `tilt` is true, or { max, optional }. */
export const steepest = ({ max = STEEPEST } = {}) => max * (Math.PI / 180);

/**
 * The player tips the whole page, like a sheet of paper in their hands, while they hold a key.
 * Everything on the page stays where it is on the page, so in there it is gravity that turns, and
 * whatever is loose follows it. The player's own figure runs and jumps as always.
 */
export class Tilt {
  angle = 0;
  /** One step earlier, for drawing in between. */
  before = 0;
  #speed = 0;
  #physics;
  #slicked = new Map(); // colliders that are slippery now, and how they were: handle: { collider, friction, rule }
  #friction = NaN; // the most that anything loose has now
  #isOn;

  /** @param spec the level's `tilt`. With `optional` it is off until someone turns it on. */
  constructor(spec, physics) {
    this.max = steepest(spec === true ? {} : spec);
    this.isOptional = Boolean(spec.optional);
    this.#isOn = !this.isOptional;
    this.#physics = physics;
  }

  get isOn() {
    return this.#isOn;
  }

  /** Once it is off, the page goes back to level by itself. */
  set isOn(on) {
    this.#isOn = on;
  }

  /** The tilt to draw, alpha of the way from the last step to this one. */
  shown(alpha) {
    return this.before + (this.angle - this.before) * alpha;
  }

  /** One step, before anything asks which way is down. `lean` is how far to tip it, from -1 to 1. */
  update(dt, lean) {
    this.before = this.angle;
    const goal = this.#isOn ? lean * this.max : 0;
    if (this.angle !== goal || this.#speed) {
      // A critically damped spring, worked out exactly.
      const off = this.angle - goal;
      const push = (this.#speed + QUICKNESS * off) * dt;
      const fade = Math.exp(-QUICKNESS * dt);
      this.angle = goal + (off + push) * fade;
      this.#speed = (this.#speed - QUICKNESS * push) * fade;
      if (Math.abs(this.angle - goal) < LEVEL && Math.abs(this.#speed) < LEVEL) {
        this.angle = goal;
        this.#speed = 0;
      }
      this.#physics.tilt(this.angle);
    }
    if (this.angle) this.#slick();
    else if (this.#slicked.size) this.#dry();
  }

  reset() {
    this.angle = this.before = this.#speed = 0;
    this.#physics.tilt(0);
    this.#dry();
  }

  /** Everything loose slides more easily. New things can turn up at any time. */
  #slick() {
    const { world, RAPIER } = this.#physics;
    const exact = DULL + (SLICK - DULL) * Math.min(1, Math.abs(this.angle) / SLIPPERY);
    const friction = Math.round(exact / GRIP_STEP) * GRIP_STEP;
    const apply = (it) => regrip(it.collider, Math.min(it.friction, friction), RAPIER.CoefficientCombineRule.Min);
    if (friction !== this.#friction) {
      this.#friction = friction;
      for (const [handle, it] of this.#slicked) {
        if (it.collider.isValid()) apply(it);
        else this.#slicked.delete(handle);
      }
    }
    world.forEachCollider((collider) => {
      if (this.#slicked.has(collider.handle) || !collider.parent()?.isDynamic()) return;
      const it = { collider, friction: collider.friction(), rule: collider.frictionCombineRule() };
      this.#slicked.set(collider.handle, it);
      apply(it);
    });
  }

  /** The page lies level again, and everything has its own grip back. */
  #dry() {
    for (const { collider, friction, rule } of this.#slicked.values()) {
      if (collider.isValid()) regrip(collider, friction, rule);
    }
    this.#slicked.clear();
  }
}

/** Rapier only looks at friction when a contact is new or a collider moves on its body, so say that it did. */
function regrip(collider, friction, rule) {
  collider.setFriction(friction);
  collider.setFrictionCombineRule(rule);
  collider.setTranslationWrtParent(collider.translationWrtParent());
}
