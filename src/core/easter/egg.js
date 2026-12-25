import { Group } from 'three';
import { eggArt, eggOutline, LONG, nestArt } from './eggArt.js';
import { GONE } from './dye.js';

const DENSITY = 28; // kg per square metre, like an apple, so it floats
const GIANT = 34;
const LIMITS = { fragile: 7, giant: 8 }; // metres per second lost in one blow that crack an egg. Falling 1.2 m and 1.6 m does that

/**
 * An egg, which lies on its side: { x, y, r, angle, color, fragile, crack, density }, 2r thick and a quarter longer than that.
 * Among a level's `apples` it has to get into a basket. With `fragile: true` a blow breaks it, and a fresh one lies in its nest.
 * Among the `boulders` it is a giant one that a harder blow cracks open. `crack` is the speed that it can stand.
 */
export function makeEgg({ x, y, r, angle = Math.PI / 2, color = null, fragile = false, giant = false, crack = giant ? LIMITS.giant : fragile ? LIMITS.fragile : Infinity, density = giant ? GIANT : DENSITY, dye }, { RAPIER, world, physics }, i = 0) {
  const outline = eggOutline(r);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(angle).setCcdEnabled(true).setAngularDamping(0.4));
  world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y]))).setDensity(density).setFriction(0.8), body);
  const art = eggArt(r, { color, kind: i, giant });
  art.position.z = 1;
  physics.track(body, art);
  const home = { x, y, angle };
  const egg = {
    body, outline, art, home, r, crack, giant, color, dye, kind: i, mix: 0,
    material: 'apple',
    /** What it gave way to in the last step, as a speed. Call `brace` before the physics step and `blow` after it. */
    brace() {
      egg.speed = body.linvel();
    },
    blow(gravity, dt) {
      const now = body.linvel();
      return Math.hypot(now.x - egg.speed.x - gravity.x * dt, now.y - egg.speed.y - gravity.y * dt);
    },
    /** Take a giant one that is cracked off the page. It keeps its place in the list of movers, which replays go by. */
    take() {
      egg.gone = true;
      physics.place(body, { x: body.translation().x, y: GONE });
      body.setEnabled(false);
    },
    reset() {
      if (giant && egg.gone) body.setEnabled(true);
      egg.gone = false;
    },
  };
  return egg;
}

/** The nest that a fragile egg lies in. */
export function nestOf({ home, r }) {
  const art = new Group();
  const nest = nestArt(r * LONG * 2 + 0.7);
  art.add(nest);
  art.position.set(home.x, home.y - r, 1.6);
  return art;
}

