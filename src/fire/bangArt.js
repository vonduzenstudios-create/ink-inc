import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { InkStrokes } from '../player/inkStrokes.js';

const BLACK = new THREE.Color(INK);
const WHITE = new THREE.Color(0xffffff);
const COLORS = [0xff5a4a, 0xffc23c, 0x4f8fd8, 0x7fbf5a, 0xb07fe0, 0xff8fc0].map((c) => new THREE.Color(c));
const HOT = new THREE.Color(0xffc23c);
const FLASH = 0.26; // seconds that the jagged star lasts
const MOST = 260; // sparks at once
const FALLS = 5; // metres per second squared
const SLOWS = 1.9; // how quickly the air stops a spark

/** What a firecracker or a rocket looks like when it goes off: a jagged star as in a comic, and coloured sparks. */
export class BangArt {
  #stars = [];
  #sparks = [];

  constructor(root) {
    this.strokes = new InkStrokes({ capacity: 40000 });
    this.strokes.mesh.position.z = 6.5;
    root.add(this.strokes.mesh);
  }

  clear() {
    this.#stars = [];
    this.#sparks = [];
  }

  add({ x, y, bang, rocket }) {
    const size = Math.sqrt(bang);
    this.#stars.push({ x, y, age: 0, r: size * (rocket ? 1.1 : 1.6), turn: Math.random() * 6 });
    const colors = [0, 1].map(() => COLORS[Math.floor(Math.random() * COLORS.length)]);
    const count = Math.round((rocket ? 64 : 22) * size);
    for (let i = 0; i < count && this.#sparks.length < MOST; i++) {
      // A rocket opens like a flower, in two rings. A cracker just scatters.
      const a = (i / count) * Math.PI * 2 + (rocket ? 0 : Math.random());
      const speed = size * (rocket ? (i % 2 ? 11 : 6.5) * (0.95 + 0.1 * Math.random()) : 4 + 9 * Math.random());
      this.#sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: rocket ? 1.1 + 0.5 * Math.random() : 0.35 + 0.5 * Math.random(), color: colors[i % 2], size: rocket ? 0.09 : 0.065 });
    }
  }

  /** dt is game time. */
  render(dt) {
    for (const star of this.#stars) star.age += dt;
    this.#stars = this.#stars.filter(({ age }) => age < FLASH);
    for (const s of this.#sparks) {
      s.age += dt;
      const slow = Math.exp(-SLOWS * dt);
      s.vx *= slow;
      s.vy = s.vy * slow - FALLS * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.#sparks = this.#sparks.filter(({ age, life }) => age < life);
    this.#draw();
  }

  #draw() {
    const { strokes } = this;
    strokes.begin();
    for (const { x, y, vx, vy, age, life, color, size } of this.#sparks) {
      const thin = 1 - (age / life) ** 3;
      const tail = { x: x - vx * 0.05, y: y - vy * 0.05 };
      strokes.line([tail, { x, y }], (k) => size * 1.9 * thin * (0.3 + 0.7 * k), BLACK);
      strokes.line([tail, { x, y }], (k) => size * thin * (0.3 + 0.7 * k), color);
    }
    for (const { x, y, age, r, turn } of this.#stars) {
      const t = age / FLASH;
      const wide = r * (0.55 + 0.6 * Math.sqrt(t));
      for (const [share, color] of [[1.16, BLACK], [1, HOT], [0.6 + 0.4 * t, WHITE]]) this.#star(x, y, wide * share, turn, color, 0.5 + 0.35 * (1 - t));
    }
    strokes.end();
  }

  #star(x, y, r, turn, color, deep) {
    const spikes = 11;
    const at = (i) => {
      const a = turn + (i / (spikes * 2)) * Math.PI * 2;
      const far = i % 2 ? r * deep : r * (0.85 + 0.3 * Math.abs(Math.sin(i * 2.7 + turn)));
      return [x + Math.cos(a) * far, y + Math.sin(a) * far];
    };
    this.strokes.z += 0.002;
    for (let i = 0; i < spikes * 2; i++) this.strokes.triangle(x, y, ...at(i), ...at((i + 1) % (spikes * 2)), color);
  }

  dispose() {
    this.strokes.dispose();
    this.strokes.mesh.removeFromParent();
  }
}
