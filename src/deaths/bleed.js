import * as THREE from 'three';
import { ACCENT, INK } from '../art/palette.js';
import { Figure } from '../player/figure.js';
import { BONES, build, mix, shoulder, smooth } from '../player/poses.js';
import { InkCloud } from './inkCloud.js';

const DEPTH = 3; // behind the water, which tints it
const TALL = 1.68;
const LIMP = 0.55; // seconds until they hang limp
const FADE_FROM = 0.2; // when their lines begin to dissolve
const FADE = 1.15; // seconds until the last of them has
const BLACK = new THREE.Color(INK);

/** Arms and legs drifting, face down. */
const limp = (time) => {
  const sway = Math.sin(time * 2.6);
  return build({
    hipY: 0.86, lean: 0.55 + sway * 0.05, bend: 0.35, nod: 0.3,
    near: [0.12 + sway * 0.05, 0.12, -0.9], far: [-0.3 - sway * 0.05, 0.2, -1.2],
    nearArm: { swing: 1.75 + sway * 0.14, elbow: -0.5 }, farArm: { swing: 2.5 - sway * 0.12, elbow: -0.6 },
  });
};

/** The figure sinks and its lines come apart, and their ink spreads out in the water. */
export class Bleed {
  constructor({ root, feet, pose, turn, a, b, isUnderWater, getLook }) {
    this.root = root;
    this.feet = feet;
    this.pose = pose;
    this.turn = turn;
    this.above = Math.max(0.1, a); // water above the feet when they fell in
    this.sink = Math.max(0, Math.min(b, TALL + 0.35 - a)); // how far they go down, at most until they are all under
    this.age = 0;
    this.isUnderWater = isUnderWater;
    this.figure = new Figure(getLook);
    this.figure.mesh.position.z = DEPTH;
    root.add(this.figure.mesh);
    this.cloud = new InkCloud(root, isUnderWater, { x: feet.x, y: feet.y - this.sink + 0.6 });
    this.bubbles = Array.from({ length: 6 }, (_, i) => ({ wait: 0.12 + i * 0.13 + Math.random() * 0.1, x: 0, y: 0, r: 0.035 + Math.random() * 0.045 }));
    const sources = this.#sources();
    sources.forEach(([x, y, delay, r], i) => this.cloud.add(x, y, { delay, size: r, color: i % 4 === 3 ? 1 : 0 }));
  }

  get #depth() {
    return this.sink * (1 - Math.exp(-this.age * 4.2)) + Math.max(0, this.age - 0.4) * Math.min(0.12, this.sink);
  }

  /** The parts of the body that the ink comes out of, as [x, y, seconds until then, size]. */
  #sources() {
    const { feet, sink } = this;
    const pose = this.#poseAt(LIMP);
    const s = shoulder(pose);
    const places = [
      [pose.nearFootX, pose.nearFootY, 0.05], [pose.hipX, pose.hipY, 0.3], [s.x, s.y, 0.45], [pose.nearHandX, pose.nearHandY, 0.3],
      [pose.farFootX, pose.farFootY, 0.1], [(pose.hipX + s.x) / 2, (pose.hipY + s.y) / 2, 0.4],
      [s.x + 0.12, s.y + BONES.head, 0.55], [pose.farHandX, pose.farHandY, 0.35],
      [(pose.hipX + pose.nearFootX) / 2, pose.hipY / 2, 0.2],
    ];
    return places.map(([x, y, delay], i) => {
      const at = this.#warp({ x: x * this.turn, y }, 1);
      return [feet.x + at.x, feet.y - sink * 0.92 + at.y, delay, i === 5 ? 1.25 : 0.8 + Math.random() * 0.4];
    });
  }

  #poseAt(age) {
    return this.pose ? mix(this.pose, limp(age), smooth(age / LIMP)) : limp(age);
  }

  /** In shallow water they can't sink, so they melt into it instead. */
  #warp({ x, y }, melted) {
    const low = Math.min(1, (this.above + this.sink * 0.92) / (TALL + 0.1));
    const share = 1 - (1 - low) * melted;
    return { x: x * (1 + (1 - share) * 0.7), y: y * share };
  }

  update(dt) {
    this.age += dt;
    const { age, feet } = this;
    this.cloud.update(dt);
    const faded = (age - FADE_FROM) / FADE;
    const { strokes, mesh } = this.figure;
    mesh.visible = age < FADE_FROM + FADE + 0.6;
    if (!mesh.visible) return;
    const top = { x: feet.x, y: feet.y - this.#depth };
    mesh.position.set(top.x, top.y, DEPTH);
    if (faded < 1) {
      const melted = smooth(age / 0.7);
      this.figure.draw(this.#poseAt(age), this.turn, age, {
        warp: (p) => {
          const at = this.#warp(p, melted);
          // Lines waver more and more as they come apart.
          const loose = Math.max(0, faded) * 0.13;
          return { x: at.x + Math.sin(at.y * 9 + age * 5) * loose, y: at.y + Math.sin(at.x * 8 - age * 4) * loose };
        },
        ink: faded > 0 ? (p) => dissolved(p, faded) : null,
      });
    } else strokes.begin();
    this.#bubble(dt, top);
    strokes.end();
  }

  /** Air that rises from the head to the surface. */
  #bubble(dt, top) {
    for (const bubble of this.bubbles) {
      if (this.age < bubble.wait || bubble.gone) continue;
      if (!bubble.free) Object.assign(bubble, { free: true, x: this.feet.x + this.turn * 0.35 + (Math.random() - 0.5) * 0.25, y: top.y + Math.min(1.5, this.above + this.sink * 0.5) });
      bubble.y += dt * (1.3 + bubble.r * 8);
      const x = bubble.x + Math.sin(this.age * 9 + bubble.wait * 40) * 0.05;
      if (!this.isUnderWater({ x, y: bubble.y + bubble.r })) {
        bubble.gone = true;
        continue;
      }
      const ring = Array.from({ length: 13 }, (_, i) => ({ x: x - top.x + Math.cos((i / 6) * Math.PI) * bubble.r, y: bubble.y - top.y + Math.sin((i / 6) * Math.PI) * bubble.r }));
      this.figure.strokes.line(ring, () => 0.022, BLACK, true);
    }
  }

  get done() {
    return this.cloud.done && !this.figure.mesh.visible;
  }

  dispose() {
    this.figure.dispose();
    this.cloud.dispose();
  }
}

/** Share of its width that a line still has. It goes in patches, like ink that lifts off paper. */
function dissolved({ x, y }, faded) {
  const patch = 0.5 + 0.25 * Math.sin(x * 23 + y * 11) + 0.25 * Math.sin(y * 29 - x * 7);
  return Math.min(1, Math.max(0, (patch * 0.6 + 1 - faded * 1.6) * 1.6));
}
