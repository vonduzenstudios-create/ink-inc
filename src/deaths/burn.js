import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { Figure } from '../player/figure.js';
import { build, mix, smooth } from '../player/poses.js';

const DEPTH = 6.2; // in front of the flames, or nobody would see them
const CATCH = 0.16; // seconds until the fire starts to climb
const CLIMB = 1.0; // seconds from the feet to the top of the head
const TALL = 1.8;
const FLAKES = 46;
const SOOT = 0x5a3a22;
const BLACK = new THREE.Color(INK);
const EMBER = new THREE.Color(0xff6a1f);
const GLOW = new THREE.Color(0xffc23c);

/** Hopping from one foot to the other with the arms in the air. */
const hot = (time) => {
  const hop = Math.sin(time * 26);
  const wave = Math.sin(time * 31);
  return build({
    hipY: 0.84 + Math.abs(hop) * 0.05, lean: hop * 0.12, bend: -0.12, nod: -0.35 + wave * 0.12,
    near: [0.16, 0.05 + Math.max(0, hop) * 0.3, -0.2], far: [-0.16, 0.05 + Math.max(0, -hop) * 0.3, -0.2],
    nearArm: { swing: 2.6 + wave * 0.4, elbow: 0.5 - wave * 0.4 }, farArm: { swing: -2.6 + wave * 0.4, elbow: -0.5 - wave * 0.4 },
  });
};

/** Like a sheet of paper, they burn from the feet up: a glowing edge eats their lines, and ash floats off. */
export class Burn {
  constructor({ root, feet, pose, turn }) {
    this.root = root;
    this.feet = feet;
    this.turn = turn;
    this.pose = pose ?? hot(0);
    this.age = 0;
    this.flakes = [];
    this.shed = 0;
    this.figure = new Figure();
    this.figure.mesh.position.set(feet.x, feet.y, DEPTH);
    root.add(this.figure.mesh);
    emit('splat', { x: feet.x, y: feet.y, size: 0.9, color: SOOT });
  }

  /** How high the fire has come. */
  get #front() {
    const t = (this.age - CATCH) / CLIMB;
    return t < 0 ? -0.1 : TALL * (0.25 * t + 0.75 * t * t) + 0.02;
  }

  update(dt) {
    this.age += dt;
    const { figure, age } = this;
    const front = this.#front;
    const edge = [];
    if (front < TALL) {
      const pose = mix(this.pose, hot(age), smooth(age / 0.14));
      figure.draw(pose, this.turn, age, {
        face: front > 1.15 ? 0 : 1,
        ink: (p) => {
          const past = front + 0.07 * Math.sin(p.x * 21 + p.y * 9) - p.y;
          if (past > -0.07 && past < 0.03) edge.push({ x: p.x, y: p.y });
          return smooth(-past / 0.05);
        },
      });
      this.#feed(front, edge);
    } else figure.strokes.begin();
    for (const { x, y } of edge) {
      figure.strokes.disc(x, y, 0.062, EMBER, 9);
      figure.strokes.disc(x, y, 0.03, GLOW, 7);
    }
    this.#float(dt, edge);
    figure.strokes.end();
  }

  /** Real flames, which go on wherever their lines burn. */
  #feed(front, edge) {
    const { x, y } = this.feet;
    const from = edge.length ? edge : [{ x: -0.1, y: 0.1 }, { x: 0.12, y: 0.1 }];
    const share = Math.min(1, this.age / 0.2);
    emit('flames', from.map((p) => ({ x: x + p.x, y: y + p.y, size: 0.55 * share })));
    // A little ahead of that they are only starting to.
    if (front > 0) emit('flames', [{ x, y: y + Math.min(front + 0.25, TALL - 0.2), size: 0.4 * share }]);
  }

  /** Flakes of ash come off where the edge is, and drift up. */
  #float(dt, edge) {
    if (edge.length) this.shed += (dt / CLIMB) * FLAKES;
    for (; this.shed > 1; this.shed--) {
      const from = edge[Math.floor(Math.random() * edge.length)];
      if (from) this.flakes.push({ x: from.x, y: from.y, vx: (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.6, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 9, size: 0.05 + Math.random() * 0.07, age: 0, life: 0.8 + Math.random() * 0.9 });
    }
    for (const f of this.flakes) {
      f.age += dt;
      f.vx += (Math.sin(f.age * 5 + f.turn) * 3 - f.vx * 1.4) * dt;
      f.vy += (0.9 - f.vy) * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.turn += f.spin * dt;
      const thin = 1 - (f.age / f.life) ** 2;
      const [dx, dy] = [Math.cos(f.turn) * f.size, Math.sin(f.turn) * f.size];
      const curled = [{ x: f.x - dx, y: f.y - dy }, { x: f.x - dy * 0.3, y: f.y + dx * 0.3 }, { x: f.x + dx, y: f.y + dy }];
      this.figure.strokes.line(curled, () => 0.05 * thin, f.age < 0.22 ? EMBER : BLACK);
    }
    this.flakes = this.flakes.filter(({ age, life }) => age < life);
  }

  get done() {
    return this.age > CATCH + CLIMB && !this.flakes.length;
  }

  dispose() {
    this.figure.dispose();
  }
}
