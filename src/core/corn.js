import { Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { DOOR, INK } from '../art/palette.js';
import { emit } from './events.js';

const DENSITY = 28; // kg per square metre of a kernel. It weighs the same right after it has popped
const SWELLS = 2.15; // times its radius
const TAKES = 0.14; // seconds until it is that big
const REACHES = 3.6; // metres above a fire that it is hot, also through the bottom of a pot
const BESIDE = 0.5; // and to its sides
const COOKS = { fire: 2.2, flame: 0.5 }; // seconds in the heat until it pops, on average
const FLAME = 1.1; // metres around something else that burns
const SETS_OFF = { reach: 1.4, by: 0.4 }; // a kernel that pops brings those around it this much closer to it
const JUMP = 3.2; // metres per second
const CLINGS = { after: 2.5, friction: 1.2, damping: 8, times: 3 }; // popped corn hooks into itself, so that a heap of it can be walked on, for which it also has to be `times` as heavy. At first it still runs over
const LOOSE = { friction: 0.25, damping: 0.8 };
const SIDES = 14;
const LINE = 0.1;
const FLUFF = 0xf6d98a;

const around = (n, far) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * far(t), y: Math.sin(t) * far(t) }));

/** A kernel of popcorn, a ball with `kind: 'corn'`: { x, y, r }. Over a fire it pops: it jumps, and is more than twice as large from then on. */
export function makeCorn({ x, y, r }, { RAPIER, world, physics }, i = 0) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true).setAngularDamping(LOOSE.damping));
  const collider = world.createCollider(RAPIER.ColliderDesc.ball(r).setDensity(DENSITY).setFriction(LOOSE.friction).setRestitution(0.05), body);
  const art = kernelArt(r);
  const slow = 0.65 + 0.7 * ((i * 0.618) % 1); // they don't all pop at once
  let size = r;
  let isFluffy = false;
  let heat = 0;
  let since = -1; // seconds since it popped

  const cling = (does) => {
    const { friction, damping, times = 1 } = does ? CLINGS : LOOSE;
    collider.setDensity(DENSITY * (r / size) ** 2 * times);
    collider.setFriction(friction);
    body.setAngularDamping(damping);
  };

  const corn = {
    body, art, outline: around(SIDES, () => r), material: 'apple', corn: true, grows: true, home: { x, y },
    get r() { return size; },
    get isPopped() { return since >= 0; },
    warm(by) { heat += by; },

    resize(next) {
      if (next === size) return;
      corn.show(next);
      collider.setRadius(next);
      collider.setDensity(DENSITY * (r / next) ** 2);
    },

    /** Only draw it at another size, as replays do. */
    show(next) {
      size = next;
      const fluffy = size > r * 1.05;
      if (fluffy !== isFluffy) {
        isFluffy = fluffy;
        for (const { geometry, material } of art.children) {
          geometry.dispose();
          material.dispose();
        }
        art.clear();
        art.add(...(fluffy ? popcornArt(r * SWELLS, i) : kernelArt(r)).children);
      }
      const full = fluffy ? r * SWELLS : r;
      art.scale.setScalar(size / full);
      corn.outline = around(SIDES, () => size);
    },

    /** Before each physics step. */
    act(dt, { fire, corns }) {
      if (since >= 0) {
        if (since >= CLINGS.after) return;
        since += dt;
        if (since >= CLINGS.after) cling(true);
        if (size < r * SWELLS) corn.resize(r * (1 + (SWELLS - 1) * Math.min(1, since / TAKES)));
        return;
      }
      if (!fire) return;
      const at = body.translation();
      const isOver = fire.hearths.some((h) => !h.out && Math.abs(h.x - at.x) < h.w / 2 + BESIDE && at.y > h.y - 0.2 && at.y < h.y + REACHES);
      const isBeside = fire.kindling.spots.some((spot) => spot.age >= 0 && Math.hypot(spot.x - at.x, spot.y - at.y) < FLAME);
      if (isOver || isBeside) heat += dt / (isBeside ? COOKS.flame : COOKS.fire);
      if (heat < slow) return;
      since = 0;
      const t = i * 2.4;
      const { x: vx, y: vy } = body.linvel();
      body.setLinvel({ x: vx + Math.cos(t) * JUMP * 0.4, y: vy + JUMP }, true);
      body.setAngvel(Math.sin(t) * 9, true);
      for (const other of corns) {
        const p = other.body.translation();
        if (!other.isPopped && Math.hypot(p.x - at.x, p.y - at.y) < SETS_OFF.reach) other.warm(SETS_OFF.by);
      }
      emit('sound', { name: 'pop', x: at.x, y: at.y, rate: 1.5 + 0.5 * Math.sin(t), gain: 0.5 });
    },

    reset() {
      heat = 0;
      since = -1;
      corn.resize(r);
      cling(false);
    },
  };
  art.position.z = 1;
  physics.track(body, art);
  return corn;
}

function kernelArt(r) {
  const drop = around(20, (t) => (r - LINE / 2) * (1 + 0.1 * Math.max(0, Math.cos(t - Math.PI / 2)) ** 6));
  const art = outlinedShape(drop, DOOR, { movable: true, line: LINE, inner: 0.03, gap: 0.08 });
  const tip = new Mesh(lineGeometry([{ x: -r * 0.2, y: r * 0.55 }, { x: r * 0.2, y: r * 0.55 }], r * 0.3), lineMaterial(0xffffff));
  tip.position.z = 0.015;
  art.add(tip);
  return art;
}

function popcornArt(r, i) {
  const lobes = 5 + (i % 2);
  const art = outlinedShape(around(40, (t) => (r - LINE / 2) * (0.92 + 0.13 * Math.abs(Math.sin((t * lobes) / 2 + i)))), FLUFF, { fill: 0xffffff, line: LINE, inner: 0.05, gap: 0.12 });
  const curl = (cx, cy, far, from, long, color, width) => {
    const line = new Mesh(lineGeometry(Array.from({ length: 8 }, (_, k) => from + (long * k) / 7).map((t) => ({ x: r * (cx + Math.cos(t) * far), y: r * (cy + Math.sin(t) * far) })), width), lineMaterial(color));
    line.position.z = 0.03;
    art.add(line);
  };
  curl(-0.2, 0.15, 0.32, i, 2.6, INK, 0.05);
  curl(0.28, -0.2, 0.28, i + 2.5, 2.4, INK, 0.05);
  curl(0, 0, 0.1, 0, 5.5, DOOR, 0.14);
  return art;
}
