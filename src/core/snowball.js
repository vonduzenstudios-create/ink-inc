import { Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { SNOW } from '../art/palette.js';
import { readContacts } from '../ink/contacts.js';

const DENSITY = 22; // kg per square metre, so one of 2.4 m across weighs 100 kg. Water is 38, so it floats.
const GROWS = 0.055; // metres of radius for each metre that it rolls over snow
const MOST = 2.4; // the largest radius, unless the level says otherwise
const DRAG = 0.6; // snow slows it down, so it doesn't roll on forever
const LEAST = 0.3; // what is left of one that melts. It is too small to put out a fire
const MELTS = 0.8; // metres of radius a second in a fire
const REDRAW = 0.05; // how much it may be stretched before its lines are drawn again
const SIDES = 48;
const LINE = 0.13;

/**
 * A snowball: { x, y, r, kind: 'snow', most }. It picks up snow as it rolls over ground under the open sky, so it gets
 * bigger and heavier, up to a radius of `most`. In a fire it melts, and puts the fire out if it is big enough.
 */
export function makeSnowball({ x, y, r, most = MOST }, { RAPIER, world, physics, isOpen = () => true }) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true).setAngularDamping(DRAG));
  const collider = world.createCollider(RAPIER.ColliderDesc.ball(r).setDensity(DENSITY).setFriction(0.9).setRestitution(0), body);
  const art = drawn(r);
  let size = r;
  let drawnAt = r;

  const ball = {
    body, art, outline: circle(r), material: 'apple', snow: true, grows: true, home: { x, y },
    get r() { return size; },

    /** Change its size in the physics as well as on the page. */
    resize(next) {
      if (next === size) return;
      ball.show(next);
      collider.setRadius(next);
    },

    /** Only draw it at another size, as replays do. */
    show(next) {
      size = next;
      if (Math.abs(size / drawnAt - 1) > REDRAW) {
        const fresh = drawn(size);
        dispose(art);
        art.add(...fresh.children);
        ball.outline = circle(size);
        drawnAt = size;
      }
      art.scale.setScalar(size / drawnAt);
    },

    /** Call after each physics step. */
    roll(dt) {
      if (size >= most || body.isSleeping()) return;
      const way = Math.abs(body.angvel()) * size * dt;
      if (way < 1e-4) return;
      let onSnow = false;
      readContacts(world, collider, dt, (at, fx, fy, other) => {
        onSnow ||= Boolean(other.parent()?.isFixed()) && other.friction() > 0.5 && isOpen({ x: at.x, y: at.y + 0.05 + size * 2 });
      });
      if (onSnow) ball.resize(Math.min(most, size + way * GROWS));
    },

    /** It lies in a fire for a moment. */
    melt(dt) {
      if (size > LEAST) ball.resize(Math.max(LEAST, size - MELTS * dt));
      body.wakeUp();
    },

    /** Whether it is wet enough at a point to put out what burns there. */
    douses(at) {
      const { x: cx, y: cy } = body.translation();
      return size > LEAST && Math.hypot(at.x - cx, at.y - cy) < size + 0.12;
    },

    reset() {
      ball.resize(r);
    },
  };
  art.position.z = 1;
  physics.track(body, art);
  return ball;
}

const circle = (r, n = SIDES) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r }));

/** White, with the trail of its own rolling in it, which also shows how it turns. */
function drawn(r) {
  const art = outlinedShape(circle(r - LINE / 2), SNOW, { fill: 0xffffff, line: LINE, inner: 0.05, gap: 0.13 });
  const turns = Math.max(1, r / 0.55);
  const n = Math.ceil(turns * 26);
  const curl = Array.from({ length: n + 1 }, (_, i) => i / n).map((t) => {
    const [far, angle] = [r * 0.1 + (r * 0.62) * t, t * turns * Math.PI * 2];
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far };
  });
  const line = new Mesh(lineGeometry(curl, 0.06), lineMaterial(SNOW));
  line.position.z = 0.015;
  art.add(line);
  return art;
}

function dispose(art) {
  for (const { geometry, material } of art.children) {
    geometry.dispose();
    material.dispose();
  }
  art.clear();
}
