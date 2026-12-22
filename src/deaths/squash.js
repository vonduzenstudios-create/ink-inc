import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { accentDrop } from '../looks/colors.js';
import { Figure } from '../player/figure.js';
import { build, mix, smooth } from '../player/poses.js';
import { BODY } from '../player/tuning.js';
import * as THREE from 'three';
import { Drops, slopeUnder } from './drops.js';

const TALL = 1.68; // metres from the feet to the top of the head
const WIDE = BODY.halfWidth * 2 + 0.1; // the same from a wall to the far side of the body
const FLAT = 0.09; // metres that are left once flat
const SPREAD = 0.95; // how much longer what is flattened gets
const SPREAD_UP = 0.35; // the same up a wall, from the feet
const LIFT = 0.11; // metres from the surface to the flat figure, so that it lies on the bold line of the ground
const SLOWEST = 5; // metres per second at which something presses down in the animation, at least
const REST = 0.5; // seconds that the flat figure stays before it runs out into its puddle
const RUN_OUT = 0.45;
const DEPTH = 3;
const BLACK = new THREE.Color(INK);

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const between = (low, high) => low + Math.random() * (high - low);

/** Arms thrown up, just as it hits. */
const shocked = build({
  hipY: 0.7, lean: 0.05, bend: -0.1, nod: -0.3,
  near: [0.3, 0.05, 0.1], far: [-0.3, 0.05, 0.1],
  nearArm: { swing: 2.5, elbow: 0.3 }, farArm: { swing: -2.5, elbow: -0.3 },
});

/**
 * The figure is pressed flat against a floor or wall, wobbles like a pancake, and runs out into a
 * puddle. Places are measured along the surface and up from it. A subclass says how low the thing
 * that presses is at each place, with `room(along)`, and when the ink bursts out.
 */
class Flattened {
  constructor({ root, feet, pose, turn, solids, getLook, wall = 0 }) {
    this.root = root;
    this.wall = wall;
    this.turn = turn;
    this.pose = pose;
    this.origin = { x: feet.x + wall * BODY.halfWidth, y: feet.y };
    this.slope = wall ? 0 : slopeUnder(feet, solids);
    this.tall = wall ? WIDE : TALL;
    this.age = 0;
    this.sinceFlat = -1; // seconds, once they are flat
    this.figure = new Figure(getLook);
    this.figure.mesh.position.set(this.origin.x, this.origin.y, DEPTH);
    root.add(this.figure.mesh);
    this.drops = new Drops(root, solids);
  }

  /** From along and up the surface to metres from the origin. */
  place(along, up) {
    if (this.wall) return { x: -this.wall * up, y: along };
    const angle = this.slope * smooth(this.age / 0.08);
    return { x: along * Math.cos(angle) - up * Math.sin(angle), y: along * Math.sin(angle) + up * Math.cos(angle) };
  }

  /** How far a flat thing springs back, from 0 to 1 and below. */
  get wobble() {
    const t = this.sinceFlat;
    return t < 0 ? 0 : Math.exp(-t * 9) * Math.sin(t * 34);
  }

  /** Where a point of the standing figure is now. */
  warp({ x, y }) {
    const [side, height] = this.wall ? [y, BODY.halfWidth - x * this.wall] : [x, y];
    const up = Math.max(0, height);
    const along = side + this.shove(up);
    const share = clamp(this.room(along) / this.tall, FLAT / this.tall, 1);
    const pressed = 1 - share;
    const thick = up * share * (1 + 0.9 * this.wobble * pressed) * (1 - this.gone * 0.8);
    const spread = this.wall ? SPREAD_UP : SPREAD;
    return this.place(along * (1 + spread * pressed * (1 + 0.16 * this.wobble)), thick + LIFT * pressed);
  }

  /** How far the figure is pushed along the surface, more so further up. */
  shove() {
    return 0;
  }

  /** Share of the flat figure that has run out into the puddle. */
  get gone() {
    return smooth((this.sinceFlat - REST) / RUN_OUT);
  }

  update(dt) {
    this.age += dt;
    const before = this.sinceFlat;
    if (before >= 0) this.sinceFlat += dt;
    else if (this.isFlat) {
      this.sinceFlat = 0;
      this.burst();
    }
    this.drops.update(dt);
    const { gone } = this;
    this.figure.mesh.visible = gone < 1;
    if (gone >= 1) return;
    const pose = this.pose ? mix(this.pose, shocked, smooth(this.age / 0.07)) : shocked;
    this.figure.draw(pose, this.turn, this.age, {
      warp: (p) => this.warp(p),
      ink: gone ? () => 1 - gone : null,
    });
    if (this.sinceFlat >= 0) this.#puddle(1 - gone);
  }

  /** Ink that seeps out from under the flat figure. */
  #puddle(left) {
    const wide = (0.5 + (this.wall ? 0.3 : 0.85) * (1 - Math.exp(-this.sinceFlat * 7))) * (0.5 + 0.5 * left);
    const { strokes } = this.figure;
    const points = Array.from({ length: 13 }, (_, i) => this.place((this.wall ? 0.9 : 0) + (i / 6 - 1) * wide, 0.06));
    strokes.line(points, (t) => 0.13 * left * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) ** 0.6 * (1 + 0.15 * Math.sin(t * 23)), BLACK);
    strokes.end();
  }

  /** Ink bursts out both ways along the surface, and some of it up. `lean` favours one way. */
  spray(strength, lean = 0) {
    const middle = this.wall ? 0.9 : 0;
    const { origin, drops } = this;
    const splat = (along, up, size, color) => {
      const p = this.place(middle + along, up);
      emit('splat', { x: origin.x + p.x, y: origin.y + p.y, size, color });
    };
    splat(0, 0.12, 1.5, INK);
    for (const side of [-1, 1]) splat(side * between(0.55, 0.8), between(0.05, 0.2), between(0.55, 0.8), INK);
    splat(between(-0.5, 0.5), 0.3, 0.4, accentDrop(this.figure.getLook()));
    for (let i = 0; i < 34; i++) {
      const side = Math.random() < 0.5 + lean * 0.3 ? 1 : -1;
      const from = this.place(middle + side * between(0.2, 0.75), 0.08);
      const fast = between(2, 8.5) * strength;
      const steep = Math.random() < 0.7 ? between(0.15, 0.6) : between(0.7, 1.25);
      const v = this.place(side * Math.cos(steep) * fast + lean * 1.5, Math.sin(steep) * fast);
      const big = i % 3 === 0;
      drops.add(origin.x + from.x, origin.y + from.y, v.x, v.y, {
        size: big ? between(0.09, 0.15) : between(0.035, 0.075),
        color: i % 6 === 1 ? accentDrop(this.figure.getLook()) : INK,
        stains: big,
      });
    }
  }

  get done() {
    return this.gone >= 1 && !this.drops.count;
  }

  dispose() {
    this.figure.dispose();
    this.drops.dispose();
  }
}

/** Something heavy came down on them, or pinned them to a wall. */
export class Squash extends Flattened {
  constructor({ a, b, ...rest }) {
    super({ ...rest, wall: Math.sign(a) });
    this.speed = clamp(b, SLOWEST, 16);
  }

  room() {
    return this.tall - this.speed * this.age;
  }

  get isFlat() {
    return this.room() <= FLAT;
  }

  burst() {
    this.spray(0.8 + this.speed / 40);
  }
}

/** Something round rolled over them: it bowls them over and flattens them bit by bit on its way. */
export class RollOver extends Flattened {
  constructor({ a, b, ...rest }) {
    super(rest);
    this.way = Math.sign(a) || 1;
    this.speed = clamp(Math.abs(a), 4, 14);
    this.radius = clamp(b, 0.6, 4);
    // The place where it stands on the ground, which starts out as far back as its side is.
    const reach = Math.min(this.radius, TALL * 0.8);
    this.start = -BODY.halfWidth - Math.sqrt(this.radius ** 2 - (this.radius - reach) ** 2);
  }

  /** How far along it has come, forward from the figure's feet. */
  get at() {
    return this.start + this.speed * this.age;
  }

  /** The gap under it. Behind the place where it stands, everything stays flat. */
  room(along) {
    const ahead = along * this.way - this.at;
    if (ahead <= 0) return 0;
    if (ahead >= this.radius) return Infinity;
    return this.radius - Math.sqrt(this.radius ** 2 - ahead ** 2);
  }

  shove(up) {
    const pushed = clamp(this.at - this.start, 0, 0.75);
    return this.way * pushed * (0.35 + (up / TALL) * 1.1);
  }

  get isFlat() {
    return this.at > 0.35;
  }

  burst() {
    this.spray(0.85 + this.speed / 45, this.way);
  }
}
