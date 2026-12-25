import { inward } from '../core/gravity.js';
import { readContacts } from '../ink/contacts.js';
import { BODY } from '../player/tuning.js';

// Kilograms, metres and seconds. The player weighs 60, a crate 30, and a drawn car or boat well under
// 100. None of these are enough to kill, whatever they do.
const HEAVY = 100; // what comes down on the player has to weigh this much, whatever its shape and wherever it hits
const BLOW = 700; // and this much times its speed
const FALLING = 4; // and move at least this fast, or walking into something propped up could bring it down on them
const ROLLING = 140; // what rolls over them has to weigh this much
const RUNS_OVER = 3; // and move at least this fast over the ground
const BOWLED = 0.08; // seconds that it has to keep pushing, unless it comes at that speed itself
const LYING = 130; // kilograms that have to lie on them, or press them against a wall
const PIN_TIME = 0.12; // seconds, so that a bump while jumping doesn't count
const GRACE = 0.6; // seconds after a start, so that what lies at the start can push them out first
const OPPOSITE = -0.6; // how much two pushes point at each other

/**
 * Notices when something really heavy squashes the player. It goes by what touching things do in the
 * physics, so nothing has to be marked as deadly. What the player stands on or is inside of never
 * counts, and neither does what throws them up. Nor does the player's own strength: running into a narrow
 * gap can press as hard as a boulder.
 */
export class Crush {
  #speeds = new Map(); // by handle, how heavy bodies moved before the step
  #pinned = 0;
  #bowled = 0;
  #age = 0;
  #turn = 0; // of the player. Pushes, not their places, are as the player sees them

  /** Call just before the physics step, when all forces are in. */
  before(world) {
    this.#speeds.clear();
    world.forEachRigidBody((body) => {
      if (!body.isDynamic() || body.isSleeping() || body.mass() < HEAVY) return;
      this.#speeds.set(body.handle, { v: body.linvel(), w: body.angvel(), c: body.worldCom() });
    });
  }

  /** Call after the step. Returns { kind, a, b, body } as in DEATHS, with the body that did it if it was moving, or null. */
  after(motor, dt) {
    this.#age += dt;
    this.#turn = motor.turn;
    if (this.#age < GRACE) return null;
    const pushes = [];
    readContacts(motor.world, motor.collider, dt, (at, fx, fy, other) => {
      const force = Math.hypot(fx, fy);
      const way = motor.toOwn({ x: fx, y: fy });
      if (force > 1) pushes.push({ at: { x: at.x, y: at.y }, x: way.x / force, y: way.y / force, force, body: other.parent() });
    });
    const run = this.#ranOver(motor, pushes, dt);
    return this.#fellOn(motor, pushes) ?? run ?? this.#pin(motor, pushes, dt);
  }

  /** Someone who is flat doesn't stop what hit them: give it back the speed that it had. */
  carryOn(body) {
    const moved = this.#speeds.get(body?.handle);
    if (!moved) return;
    body.setLinvel(moved.v, true);
    body.setAngvel(moved.w, true);
  }

  reset() {
    this.#pinned = this.#bowled = this.#age = 0;
  }

  /** How fast the surface of a heavy body came at the player, over the ground they stand on. */
  #speedOf({ body, at, x, y }, motor) {
    const moved = this.#speeds.get(body?.handle);
    if (!moved) return 0;
    const { v, w, c } = moved;
    const under = motor.ground?.velocity ?? { x: 0, y: 0 };
    const came = inward({ x: v.x - w * (at.y - c.y), y: v.y + w * (at.x - c.x) }, this.#turn);
    return (came.x - under.x) * x + (came.y - under.y) * y;
  }

  #fellOn(motor, pushes) {
    if (motor.state !== 'ground') return null; // in the air they are knocked down first
    for (const push of pushes) {
      if (push.y > -0.5 || push.body?.handle === motor.ground?.body?.handle) continue;
      const speed = this.#speedOf(push, motor);
      const mass = push.body?.isDynamic() ? push.body.mass() : 0;
      if (mass > HEAVY && speed > FALLING && mass * speed > BLOW) return { kind: 'squash', a: 0, b: speed, body: push.body };
    }
    return null;
  }

  #ranOver(motor, pushes, dt) {
    const { ground, velocity } = motor;
    const push = motor.state === 'ground' && pushes.find((p) => Math.abs(p.x) > 0.5 && p.y < 0.35
      && p.body?.isDynamic() && p.body.handle !== ground?.body?.handle && p.body.mass() > ROLLING
      && this.#speedOf(p, motor) > RUNS_OVER);
    if (!push) {
      this.#bowled = 0;
      return null;
    }
    this.#bowled += dt;
    const speed = this.#speedOf(push, motor);
    const under = ground?.velocity ?? { x: 0, y: 0 };
    const closing = speed - (velocity.x - under.x) * push.x - (velocity.y - under.y) * push.y;
    if (closing < RUNS_OVER && this.#bowled < BOWLED) return null;
    const feet = motor.toOwn(motor.body.translation()).y - BODY.halfHeight;
    return { kind: 'rollOver', a: Math.sign(push.x) * speed, b: Math.max(0.5, motor.toOwn(push.body.worldCom()).y - feet), body: push.body };
  }

  /** Something lies on them, or holds them against a wall. */
  #pin(motor, pushes, dt) {
    let most = 0;
    let wall = 0;
    for (const p of pushes) {
      const presses = p.body?.isDynamic() && (p.y < -0.3 || (p.y < 0.35 && p.body.mass() > HEAVY));
      if (!presses) continue;
      for (const q of pushes) {
        if (p.x * q.x + p.y * q.y > OPPOSITE || q.body?.handle === p.body.handle) continue;
        const [ownP, ownQ] = ownPush(motor, p, q, dt);
        const force = Math.min(p.force - ownP, q.force - ownQ);
        if (force <= most || weightBehind(motor, p.body) < LYING) continue;
        most = force;
        wall = Math.abs(q.x) > 0.7 ? -Math.sign(q.x) : 0;
      }
    }
    this.#pinned = most > LYING * motor.weightSpeed(1) ? this.#pinned + dt : 0;
    return this.#pinned > PIN_TIME ? { kind: 'squash', a: wall, b: 0 } : null;
  }
}

/**
 * How much of two pushes on the player, in newtons, is only there because they run into the gap
 * between them. The narrower the gap, the harder it wedges them.
 */
function ownPush({ velocity }, p, q, dt) {
  const across = p.x * q.y - p.y * q.x;
  if (Math.abs(across) < 0.01) return [0, 0]; // flat on both sides, so there is no way to run into it
  const push = (-velocity.x * BODY.mass) / dt; // what stops them
  return [Math.max(0, (push * q.y) / across), Math.max(0, (-push * p.y) / across)];
}

/** The mass of a body and of everything loose that touches it, directly or through others. */
function weightBehind({ world, body: player }, first) {
  const found = new Map([[first.handle, first]]);
  for (const body of found.values()) {
    for (let i = 0; i < body.numColliders(); i++) {
      const collider = body.collider(i);
      world.contactPairsWith(collider, (other) => {
        const next = other.parent();
        if (!next?.isDynamic() || next.handle === player.handle || found.has(next.handle)) return;
        world.contactPair(collider, other, (manifold) => manifold.numSolverContacts() && found.set(next.handle, next));
      });
    }
  }
  return [...found.values()].reduce((sum, body) => sum + body.mass(), 0);
}
