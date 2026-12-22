import RAPIER from '@dimforge/rapier2d-compat';

export const loadPhysics = () => RAPIER.init();

/**
 * A new 2D physics world. Wait for loadPhysics() before making the first one.
 * Units are metres and kilograms (as if one metre deep), y points up, and the game
 * plane is z = 0 in three.js.
 */
export function createPhysics({ gravity = -20 } = {}) {
  const world = new RAPIER.World({ x: 0, y: gravity });
  world.numSolverIterations = 8;

  // Dynamic bodies and the objects that draw them. Poses are kept for the last two
  // steps, so rendering can blend between them and stay smooth in slow motion.
  const tracked = new Map();

  return {
    RAPIER,
    world,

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

    /** Remember where a body is and how it moves. Returns a function that puts it back like that. */
    save(body) {
      const pose = { ...body.translation(), angle: body.rotation() };
      const type = body.bodyType();
      const velocity = { ...body.linvel() };
      const spin = body.angvel();
      return () => {
        if (body.bodyType() !== type) body.setBodyType(type, true);
        const { x, y } = body.translation();
        const hasMoved = Math.abs(x - pose.x) + Math.abs(y - pose.y) + Math.abs(body.rotation() - pose.angle) > 1e-5;
        // What lies still is best left alone.
        if (!hasMoved && body.isSleeping()) return;
        if (hasMoved) this.place(body, pose);
        body.setLinvel(velocity, true);
        body.setAngvel(spin, true);
      };
    },

    step(dt) {
      world.timestep = dt;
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
