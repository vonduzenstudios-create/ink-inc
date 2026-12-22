import { wheelRadius } from '../ink/axle.js';
import { BODY, MOVE } from './tuning.js';

const RAYS = 32;
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

/**
 * Keeps the player's footing on something round that rolls under them: on top of it like a
 * log, or inside it like a hamster wheel.
 *
 * Nothing here pushes the round thing. It only picks how fast to run, the way a person would:
 * lean ahead to speed up, stay over the middle to keep going, lean back to stop. The rolling
 * comes from the player's weight and feet. On top, the feet push it the other way, so running
 * left rolls a log to the right and carries the player along.
 */
export class Balance {
  #shapes = new WeakMap(); // body: radius, or 0 if it isn't round
  #body = null;
  #push = 0; // the direction held, and for how long it has had no effect
  #stuck = 0;

  constructor(RAPIER, world) {
    this.RAPIER = RAPIER;
    this.world = world;
  }

  reset() {
    this.#body = null;
  }

  /**
   * The horizontal speed that keeps the player balanced, or null where they should just walk.
   * `x` and `vx` are where they are and how fast they go, `point` is where they stand and
   * `push` the direction held.
   */
  speed(dt, body, x, vx, point, push) {
    if (!body?.isDynamic()) return this.#stop();
    if (body !== this.#body) {
      this.#body = body;
      this.#stuck = 0;
      this.#shapes.delete(body); // it may have been filled since last time
    }
    if (push !== this.#push) {
      this.#push = push;
      this.#stuck = 0;
    }
    const radius = this.#radius(body);
    if (!radius || this.#isPinned(body)) return null;

    const centre = body.worldCom();
    const offset = x - centre.x;
    if (Math.abs(offset) > radius * MOVE.balanceReach) return null; // too far down the side
    const rolling = body.linvel().x;
    const way = point.y < centre.y ? push : -push;

    // Something in the way, or too heavy to shift: walk off it instead of running on the spot.
    if (way && rolling * way < 0.15) this.#stuck += dt;
    else this.#stuck = 0;
    if (this.#stuck > MOVE.balancePatience) return null;

    let change = way * MOVE.runSpeed - rolling;
    if (way && change * way < 0) change = 0; // faster than running, such as downhill: keep up
    const lean = Math.min(radius * MOVE.balanceLean, MOVE.balanceMaxLean);
    const goal = clamp(change * MOVE.balanceGain, -1, 1) * lean;
    const wanted = rolling + (goal - offset) * MOVE.balanceSpeed;

    // Every change of pace also pushes the round thing the other way, and a light one a lot.
    // Allow for that, or the player keeps chasing it back and forth.
    const height = Math.max(0, point.y - (centre.y - radius));
    const inertia = body.principalInertia() + body.mass() * radius ** 2;
    return vx + (wanted - vx) / (1 + (BODY.mass * height * radius) / inertia);
  }

  #stop() {
    this.#body = null;
    return null;
  }

  /** Wheels of a car are left alone: a car rolls by gravity, and isn't driven by foot. */
  #isPinned(body) {
    let pinned = false;
    this.world.impulseJoints.forEachJointHandleAttachedToRigidBody(body.handle, () => { pinned = true; });
    return pinned;
  }

  /** The size of a body if it is round enough to roll, or 0. */
  #radius(body) {
    if (!this.#shapes.has(body)) this.#shapes.set(body, this.#measure(body));
    return this.#shapes.get(body);
  }

  /** Feel all around the outside, which works for any shape however it was made. */
  #measure(body) {
    const centre = body.worldCom();
    const far = 30;
    const outline = [];
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2;
      const dir = { x: Math.cos(a), y: Math.sin(a) };
      const ray = new this.RAPIER.Ray({ x: centre.x + dir.x * far, y: centre.y + dir.y * far }, { x: -dir.x, y: -dir.y });
      const hit = this.world.castRay(
        ray, far, true,
        this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined,
        (collider) => collider.parent()?.handle === body.handle,
      );
      if (!hit) return 0; // open on this side
      outline.push(ray.pointAt(hit.timeOfImpact));
    }
    return wheelRadius(outline);
  }
}
