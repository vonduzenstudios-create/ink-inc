import { outlinedShape } from '../art/lines.js';
import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { brush, flat, ring } from './parts.js';

const PINK = 0xc65b8a;
const PALE = 0xf6cfe0;
const HURTS = { speed: 6, mass: 30, near: 0.35 }; // what hits it has to be this fast and heavy
const REELS = 0.9; // seconds in which nothing hurts it again
const SINKS = 2.6; // metres per second that a beaten arm goes down
const ARM = { foot: 1.15, tip: 0.42, curl: 0.55, pieces: 7 };
const SLAM = { warns: 1.1, falls: 0.42, lies: 1.1, lifts: 1.6 }; // seconds
const SWAY = 0.07; // radians

/**
 * A giant squid in the water: { x, y, r, arms, hits, flip }. (x, y) is the middle of its head and `r` half its width. Something heavy and
 * fast that hits the head, such as a cannonball, beats it back: with each hit some of its arms sink, and after `hits` of them all of
 * it does. `arms: [{ x, y, h, slams, every, phase }]` stand up out of the water with their foot at (x, y), h metres high, and are in the way like a wall. One
 * with `slams: 1` comes down to the right every so many seconds (`every`), or to the left with -1. It trembles first, and squashes who is under it.
 */
export class Squid {
  #time = 0;
  #reels = 0;
  #harm = null;

  constructor({ x, y, r = 1.6, arms = [], hits = 1, flip = false }, { RAPIER, world, physics }) {
    Object.assign(this, { x, y, r, hits, physics });
    const side = flip ? -1 : 1;
    const kinematic = (at) => world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x, at.y));
    const head = [[-0.62, -1], [0.62, -1], [0.95, -0.35], [1, 0.2], [0.78, 0.95], [0.4, 1.75], [0, 2.15], [-0.4, 1.75], [-0.78, 0.95], [-1, 0.2], [-0.95, -0.35]].map(([px, py]) => ({ x: px * r, y: py * r }));
    this.body = kinematic({ x, y });
    world.createCollider(RAPIER.ColliderDesc.convexHull(flat(head)).setFriction(0.5).setRestitution(0.3), this.body);
    this.art = outlinedShape(head, PINK, { movable: true, line: 0.17, inner: 0.05, gap: 0.16 });
    const { line, fill } = brush(this.art, side);
    const at = (points) => points.map(([px, py]) => [px * r, py * r]);
    for (const s of [-1, 1]) {
      line(at([[s * 0.36 + 0.1, 0.02]]), 0.62 * r, INK, 0.03);
      line(at([[s * 0.36 + 0.1, 0.02]]), 0.5 * r, 0xffffff, 0.04);
      line(at([[s * 0.36 + 0.17, -0.03]]), 0.24 * r, INK, 0.05);
      line(at([[s * 0.68 + 0.1, 0.52], [s * 0.14 + 0.1, 0.3]]), 0.13 * r, INK, 0.06);
    }
    for (const [px, py, size] of [[-0.25, 1.35, 0.2], [0.22, 1.1, 0.26], [-0.45, 0.8, 0.16]]) fill(ring(px * r, py * r, (size * r) / 2), PALE);
    line(at([[-0.2, -0.52], [0.1, -0.42], [0.4, -0.52]]), 0.08, INK, 0.04);
    this.art.position.z = 0.7;
    physics.track(this.body, this.art);

    this.arms = arms.map((spec, i) => this.#arm(spec, i, { RAPIER, world, physics, kinematic }));
    this.movers = [{ body: this.body, outline: head, art: this.art, material: 'hollow' }, ...this.arms.map(({ body, outline, art }) => ({ body, outline, art, material: 'hollow' }))];
    this.scenery = [];
    this.reset();
  }

  /** One arm, which curls at its tip and is as stiff as a plank. */
  #arm({ x, y, h, slams = 0, every = 5, phase = 0 }, i, { RAPIER, world, physics, kinematic }) {
    const body = kinematic({ x, y });
    const lean = slams || (i % 2 ? 1 : -1);
    const middle = Array.from({ length: ARM.pieces + 1 }, (_, k) => k / ARM.pieces).map((t) => ({ x: lean * ARM.curl * (Math.sin(t * Math.PI * 1.5) * 0.45 - t * t * 0.35), y: h * t, r: (ARM.foot + (ARM.tip - ARM.foot) * t) / 2 }));
    for (let k = 0; k < ARM.pieces; k++) {
      const [a, b] = [middle[k], middle[k + 1]];
      world.createCollider(RAPIER.ColliderDesc.convexHull(flat([{ x: a.x - a.r, y: a.y }, { x: a.x + a.r, y: a.y }, { x: b.x + b.r, y: b.y }, { x: b.x - b.r, y: b.y }])).setFriction(0.4), body);
    }
    const tip = middle.at(-1);
    const cap = [0.25, 0.5, 0.75].map((t) => ({ x: tip.x + Math.cos(t * Math.PI) * tip.r, y: tip.y + Math.sin(t * Math.PI) * tip.r }));
    const outline = [...middle.map((p) => ({ x: p.x + p.r, y: p.y })), ...cap, ...middle.toReversed().map((p) => ({ x: p.x - p.r, y: p.y }))];
    const art = outlinedShape(outline, PINK, { movable: true, line: 0.15, inner: 0.045, gap: 0.13 });
    const { line } = brush(art);
    // Suckers along the side it slams with.
    for (let d = 0.5; d < h - 0.3; d += 0.55) {
      const k = Math.min(ARM.pieces - 1, Math.floor((d / h) * ARM.pieces));
      const t = (d / h) * ARM.pieces - k;
      const r = middle[k].r + (middle[k + 1].r - middle[k].r) * t;
      const at = [middle[k].x + (middle[k + 1].x - middle[k].x) * t + lean * r * 0.45, d];
      line([at], 0.3 * (0.5 + r), INK, 0.03);
      line([at], 0.3 * (0.5 + r) - 0.09, PALE, 0.04);
    }
    art.position.z = 0.75;
    physics.track(body, art);
    return { x, y, h, slams, every, phase, body, art, outline, sunk: 0, group: i };
  }

  /** How many arms are still up after some hits. */
  #left(taken) {
    return Math.ceil(this.arms.length * Math.max(0, 1 - taken / this.hits));
  }

  /** How far an arm leans to the right, and whether it is coming down now. */
  #lean({ slams, every, phase, group }) {
    const time = this.#time + phase;
    const sway = SWAY * Math.sin(time * 1.1 + group * 1.7);
    if (!slams) return { angle: sway, falls: false };
    const all = every + SLAM.warns + SLAM.falls + SLAM.lies + SLAM.lifts;
    let t = (time % all) - every;
    if (t < 0) return { angle: sway, falls: false };
    const down = -slams * (Math.PI / 2 - 0.04);
    if (t < SLAM.warns) return { angle: slams * 0.2 * (t / SLAM.warns) + 0.03 * Math.sin(t * 60), falls: false };
    t -= SLAM.warns;
    if (t < SLAM.falls) return { angle: slams * 0.2 + (down - slams * 0.2) * (t / SLAM.falls) ** 2, falls: true };
    t -= SLAM.falls;
    if (t < SLAM.lies) return { angle: down, falls: false };
    const k = (t - SLAM.lies) / SLAM.lifts;
    return { angle: down * (1 + Math.cos(Math.PI * k)) / 2, falls: false };
  }

  move(dt, { loads, motor }) {
    this.#time += dt;
    this.#reels = Math.max(0, this.#reels - dt);
    if (this.taken < this.hits && !this.#reels) this.#feel(loads);
    const beaten = this.taken >= this.hits;
    this.sunk = Math.min(this.sunk + (beaten ? SINKS * dt : 0), this.r * 5);
    const shakes = this.#reels ? 0.2 * Math.sin(this.#time * 40) * this.#reels : 0;
    this.body.setNextKinematicTranslation({ x: this.x + shakes, y: this.y - this.sunk + (beaten ? 0 : 0.12 * Math.sin(this.#time * 1.3)) });
    const standing = this.#left(this.taken);
    this.arms.forEach((arm, i) => {
      if (i >= standing) arm.sunk = Math.min(arm.sunk + SINKS * dt, arm.h + 1.5);
      const { angle, falls } = this.#lean(arm);
      const goal = arm.sunk ? angle * 0.3 : angle;
      const now = arm.body.rotation();
      arm.body.setNextKinematicRotation(now + Math.max(-12 * dt, Math.min(12 * dt, goal - now)));
      arm.body.setNextKinematicTranslation({ x: arm.x, y: arm.y - arm.sunk });
      if (falls && !arm.sunk && motor && this.#isUnder(arm, motor.body.translation())) this.#harm = { kind: 'squash', a: 0, b: 12 };
    });
  }

  /** Whether an arm that comes down is about to hit someone. */
  #isUnder({ body, h, slams }, { x, y }) {
    const at = body.translation();
    const a = body.rotation();
    if (Math.abs(a) < 0.5) return false;
    const [dx, dy] = [x - at.x, y - 0.3 - at.y];
    const along = -dx * Math.sin(a) + dy * Math.cos(a);
    const across = (dx * Math.cos(a) + dy * Math.sin(a)) * slams;
    return along > 0 && along < h + 0.2 && across > 0 && across < 1.25;
  }

  #feel(loads) {
    const { x, y } = this.body.translation();
    for (const body of loads) {
      if (!body.isDynamic() || body.mass() < HURTS.mass) continue;
      const at = body.worldCom();
      const { x: vx, y: vy } = this.#speeds.get(body.handle) ?? body.linvel();
      // It is taller than wide, so go by an ellipse.
      const far = Math.hypot((at.x - x) / (this.r + HURTS.near + 0.45), (at.y - y - this.r * 0.55) / (this.r * 1.6 + HURTS.near + 0.45));
      if (far < 1 && Math.hypot(vx, vy) > HURTS.speed) {
        this.taken++;
        this.#reels = REELS;
        break;
      }
    }
    this.#speeds.clear();
    for (const body of loads) if (body.isDynamic()) this.#speeds.set(body.handle, body.linvel());
  }

  #speeds = new Map(); // how fast everything was a step ago, because the blow itself stops it

  /** What it did to the player since the last time: a death as in src/deaths, or null. */
  takeHarm() {
    const harm = this.#harm;
    this.#harm = null;
    return harm;
  }

  /** It is heard when it is hit, and when an arm comes down. That is read off the artwork, as in a replay. */
  render() {
    const { x, y } = this.art.position;
    // They get smaller on their way down, or they would show in the ground under the water.
    const shrink = (art, sunk, most) => art.scale.setScalar(Math.max(0.01, 1 - Math.max(0, sunk) / most));
    shrink(this.art, this.y - y - 0.13, this.r * 5);
    for (const { art, y: foot, h } of this.arms) shrink(art, foot - art.position.y, h + 1.5);
    const isHit = Math.abs(x - this.x) > 0.06;
    if (isHit && !this.wasHit) emit('splash', { x, y: this.y + this.r, speed: 12, size: 1.5 });
    this.wasHit = isHit;
    for (const arm of this.arms) {
      const isDown = Math.abs(arm.art.rotation.z) > 1.4;
      if (isDown && !arm.wasDown) emit('splash', { x: arm.x + arm.slams * arm.h * 0.6, y: arm.y, speed: 11, size: 1.5 });
      arm.wasDown = isDown;
    }
  }

  reset() {
    this.#time = 0;
    this.#reels = 0;
    this.#harm = null;
    this.#speeds.clear();
    this.taken = 0;
    this.sunk = 0;
    this.physics.place(this.body, this);
    for (const arm of this.arms) {
      arm.sunk = 0;
      this.physics.place(arm.body, { x: arm.x, y: arm.y, angle: this.#lean(arm).angle });
    }
  }
}
