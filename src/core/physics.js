import RAPIER from '@dimforge/rapier2d-compat';
import { EARTH, Gravity } from './gravity.js';

export const loadPhysics = () => RAPIER.init();

/**
 * A new 2D physics world. Wait for loadPhysics() before making the first one.
 * Units are metres and kilograms (as if one metre deep), y points up, and the game
 * plane is z = 0 in three.js.
 * @param level the level's data, which can say that things fall another way (gravity.js)
 */
export function createPhysics(level = {}) {
  const pull = new Gravity(level);
  const gravity = -EARTH * pull.share;
  const world = new RAPIER.World({ x: 0, y: pull.isUneven ? 0 : gravity });
  world.numSolverIterations = 8;

  // Dynamic bodies and the objects that draw them. Poses are kept for the last two
  // steps, so rendering can blend between them and stay smooth in slow motion.
  const tracked = new Map();

  /** What a drawing of many parts feels: each part falls its own way, which moves and turns the whole. */
  const fallApart = (body, dt) => {
    const count = body.numColliders();
    const push = (body.mass() * dt) / count;
    const parts = Array.from({ length: count }, (_, i) => body.collider(i).translation());
    const middle = { x: parts.reduce((sum, { x }) => sum + x, 0) / count, y: parts.reduce((sum, { y }) => sum + y, 0) / count };
    let [fx, fy, turn] = [0, 0, 0];
    for (const at of parts) {
      const down = pull.at(at);
      const drawn = pull.drawAt(at);
      const [x, y] = [(down.x + drawn.x) * push, (down.y + drawn.y) * push];
      fx += x;
      fy += y;
      turn += (at.x - middle.x) * y - (at.y - middle.y) * x;
    }
    body.applyImpulse({ x: fx, y: fy }, false);
    body.applyTorqueImpulse(turn, false);
  };

  /** Where things don't just fall down the page, each is pushed by itself. The player's body falls by its own rules. */
  const drop = (dt) => world.forEachRigidBody((body) => {
    if (!body.isDynamic() || body.gravityScale() === 0) return;
    const at = body.worldCom();
    const drawn = pull.drawAt(at);
    const isDrawn = drawn.x !== 0 || drawn.y !== 0;
    if (body.isSleeping() && !isDrawn) return;
    const { x, y } = pull.isUneven ? pull.at(at) : { x: 0, y: 0 };
    // A long line can reach from one planet to the next. Then each end falls toward its own.
    if (pull.isUneven && body.numColliders() > 1) {
      fallApart(body, dt);
      return;
    }
    const push = body.mass() * dt;
    body.applyImpulse({ x: (x + drawn.x) * push, y: (y + drawn.y) * push }, isDrawn);
  });

  return {
    RAPIER,
    world,
    gravity: pull,

    /** Keep a three.js object on top of a body. */
    track(body, object) {
      const pose = readPose(body);
      tracked.set(body.handle, { body, object, prev: pose, next: pose });
      applyPose(object, pose);
    },

    /** Remove a body together with its tracking. The caller owns the three.js object. */
    remove(body) {
      tracked.delete(body.handle);
      world.removeRigidBody(body);
    },

    /** Put a body somewhere else at rest, without drawing it sliding there. */
    place(body, { x, y, angle = 0 }) {
      body.setTranslation({ x, y }, true);
      body.setRotation(angle, true);
      body.setLinvel({ x: 0, y: 0 }, true);
      body.setAngvel(0, true);
      const t = tracked.get(body.handle);
      if (t) t.prev = t.next = readPose(body);
    },

    /** Move a body over without changing its speed, and without drawing it sliding there. */
    shift(body, { x, y }) {
      const at = body.translation();
      body.setTranslation({ x: at.x + x, y: at.y + y }, true);
      const t = tracked.get(body.handle);
      if (!t) return;
      t.prev = { ...t.prev, x: t.prev.x + x, y: t.prev.y + y };
      t.next = { ...t.next, x: t.next.x + x, y: t.next.y + y };
    },

    /** Turn gravity for a page that is tipped by some radians, and wake everything that feels it. */
    tilt(angle) {
      world.gravity = { x: -gravity * Math.sin(angle), y: gravity * Math.cos(angle) };
      world.forEachRigidBody((body) => body.isDynamic() && body.wakeUp());
    },

    step(dt) {
      world.timestep = dt;
      if (pull.isUneven || pull.holes.length) drop(dt);
      world.step();
      for (const t of tracked.values()) {
        t.prev = t.next;
        if (!t.body.isSleeping() || t.prev.moving) t.next = readPose(t.body);
      }
    },

    /** Place tracked objects between the last two steps. alpha runs from 0 to 1. */
    render(alpha) {
      for (const { object, prev, next } of tracked.values()) {
        object.position.x = prev.x + (next.x - prev.x) * alpha;
        object.position.y = prev.y + (next.y - prev.y) * alpha;
        const turn = next.angle - prev.angle;
        // Angles wrap at ±π, so turn the short way round.
        object.rotation.z = prev.angle + Math.atan2(Math.sin(turn), Math.cos(turn)) * alpha;
      }
    },

    /** Free the whole world. Nothing in it can be used afterwards. */
    dispose() {
      tracked.clear();
      world.free();
    },
  };
}

function readPose(body) {
  const { x, y } = body.translation();
  return { x, y, angle: body.rotation(), moving: !body.isSleeping() };
}

function applyPose(object, pose) {
  object.position.x = pose.x;
  object.position.y = pose.y;
  object.rotation.z = pose.angle;
}
