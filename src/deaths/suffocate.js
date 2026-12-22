import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { Figure } from '../player/figure.js';
import { BONES, build, mix, shoulder, smooth } from '../player/poses.js';

const DEPTH = 3;
const FADE_FROM = 1.15; // seconds until their lines begin to go
const FADE = 0.6;
const GASP = 0.62; // when the last breath leaves the mouth
const BLACK = new THREE.Color(INK);
const BREATH = new THREE.Color(0x5aa9e6);

const atThroat = (pose) => {
  const s = shoulder(pose);
  return { ...pose, nearHandX: s.x + 0.13, nearHandY: s.y + 0.06, farHandX: s.x + 0.1, farHandY: s.y + 0.01 };
};
const arms = { nearArm: { swing: 0, elbow: 0 }, farArm: { swing: 0, elbow: 0 } };

// Each takes over from the one before: [from, until, pose], in seconds.
const reared = atThroat(build({ hipX: -0.04, hipY: 0.74, lean: -0.12, bend: -0.1, nod: -0.5, near: [0.16, 0.05], far: [-0.16, 0.05], ...arms }));
const kneeling = atThroat(build({ hipX: -0.02, hipY: 0.45, lean: 0.18, bend: 0.2, nod: 0.1, near: [-0.36, 0.06, -0.9], far: [-0.42, 0.06, -0.9], ...arms }));
const slumped = build({
  hipX: -0.16, hipY: 0.38, lean: 1.0, bend: 0.45, nod: 0.65, near: [-0.44, 0.06, -1.1], far: [-0.5, 0.06, -1.1],
  nearArm: { x: 0.42, y: 0.07 }, farArm: { x: 0.22, y: 0.06 },
});
const FALL = [[0, 0.28, reared], [0.32, 0.62, kneeling], [0.72, 1.05, slumped]];

/** Out of breath, they clutch their throat, drop to their knees and slump, and then fade into bubbles. */
export class Suffocate {
  constructor({ root, feet, pose, turn, follow, getLook }) {
    this.root = root;
    this.feet = { ...feet };
    this.velocity = { x: 0, y: 0 };
    this.pose = pose ?? reared;
    this.turn = turn;
    this.follow = follow;
    this.age = 0;
    this.figure = new Figure(getLook);
    root.add(this.figure.mesh);
    // The last breath, and then what is left of them.
    this.bubbles = [
      { from: GASP, r: 0.1, speed: 0.55, life: 0.9 },
      ...Array.from({ length: 9 }, (_, i) => ({ from: FADE_FROM + 0.04 + i * 0.045, r: 0.03 + ((i * 7) % 5) * 0.011, speed: 0.6 + ((i * 3) % 4) * 0.16, life: 0.75, part: i })),
    ];
  }

  /** They go where the body goes. If that is back at the start already, this drifts on like before. */
  #move(dt) {
    const at = this.follow();
    if (at && dt > 0) this.velocity = { x: (at.x - this.feet.x) / dt, y: (at.y - this.feet.y) / dt };
    this.feet = at ?? { x: this.feet.x + this.velocity.x * dt, y: this.feet.y + this.velocity.y * dt };
    this.figure.mesh.position.set(this.feet.x, this.feet.y, DEPTH);
  }

  #poseNow() {
    let { pose } = this;
    for (const [from, until, next] of FALL) pose = mix(pose, next, smooth((this.age - from) / (until - from)));
    // Shaking stops as they lose hold.
    const shake = Math.sin(this.age * 60) * 0.05 * Math.max(0, 1 - this.age / 0.7);
    return { ...pose, nod: pose.nod + shake };
  }

  update(dt) {
    this.age += dt;
    this.#move(dt);
    const { figure, age, turn } = this;
    const pose = this.#poseNow();
    const faded = (age - FADE_FROM) / FADE;
    if (faded < 1) figure.draw(pose, turn, age, { breath: 0, face: 1 - smooth(faded / 0.45), ink: faded > 0 ? (p) => dissolved(p, faded) : null });
    else figure.strokes.begin();
    for (const bubble of this.bubbles) this.#rise(bubble, pose);
    figure.strokes.end();
  }

  #rise(bubble, pose) {
    const t = (this.age - bubble.from) / bubble.life;
    if (t < 0 || t > 1) return;
    bubble.start ??= this.#placeOf(bubble, pose);
    const y = bubble.start.y + bubble.speed * bubble.life * t;
    const x = bubble.start.x + Math.sin(t * 7 + bubble.from * 30) * 0.05;
    const r = bubble.r * smooth(t / 0.25);
    const thin = 1 - smooth((t - 0.65) / 0.35);
    const ring = Array.from({ length: 17 }, (_, i) => ({ x: x + Math.cos((i / 8) * Math.PI) * r, y: y + Math.sin((i / 8) * Math.PI) * r }));
    this.figure.strokes.line(ring, () => 0.045 * thin, BLACK, true);
    this.figure.strokes.line(ring, () => 0.02 * thin, BREATH, true);
  }

  /** The mouth for the last breath, and places along the body for the others. */
  #placeOf({ part }, pose) {
    const s = shoulder(pose);
    if (part === undefined) return { x: this.figure.headAt.x + this.turn * BONES.head * 1.2, y: this.figure.headAt.y };
    const from = [{ x: pose.nearFootX, y: pose.nearFootY }, { x: pose.hipX, y: pose.hipY }, s, { x: s.x + 0.15, y: s.y }];
    const at = from[part % 4];
    const next = from[(part + 1) % 4];
    const share = (part * 0.37) % 1;
    return { x: (at.x + (next.x - at.x) * share) * this.turn, y: at.y + (next.y - at.y) * share };
  }

  get done() {
    return this.bubbles.every(({ from, life }) => this.age > from + life);
  }

  dispose() {
    this.figure.dispose();
  }
}

/** Share of its width that a line still has. It goes in patches. */
function dissolved({ x, y }, faded) {
  const patch = 0.5 + 0.25 * Math.sin(x * 23 + y * 11) + 0.25 * Math.sin(y * 29 - x * 7);
  return Math.min(1, Math.max(0, (patch * 0.6 + 1 - faded * 1.6) * 1.6));
}
