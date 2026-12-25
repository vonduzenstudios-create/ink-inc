import * as THREE from 'three';
import { INK as INK_HEX } from '../art/palette.js';
import { outward } from '../core/gravity.js';
import { InkStrokes } from './inkStrokes.js';

const INK = new THREE.Color(INK_HEX);
const MAX = 40;

/** Little ink flicks kicked up by landings, jumps, skids and wall slides. */
export class Puffs {
  constructor() {
    this.strokes = new InkStrokes({ capacity: 9000 });
    this.mesh = this.strokes.mesh;
    this.items = [];
    this.turn = 0; // of whoever kicks them up, in radians. Speeds, and places `from` where they are, turn with them
  }

  add(x, y, vx, vy, { size = 0.13, life = 0.34, from = { x: 0, y: 0 } } = {}) {
    if (this.items.length >= MAX) this.items.shift();
    const off = outward(from, this.turn);
    const speed = outward({ x: vx, y: vy }, this.turn);
    this.items.push({ x: x + off.x, y: y + off.y, vx: speed.x, vy: speed.y, size: size * (0.75 + Math.random() * 0.5), life, age: 0, spin: vx < 0 ? -1 : 1 });
  }

  /** Flicks thrown out both ways along the ground. */
  burst(x, y, strength) {
    const count = strength > 0.6 ? 3 : 2;
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        this.add(x, y, side * (1.2 + i * 1.3) * strength, (1.3 - i * 0.4) * strength, {
          from: { x: side * (0.12 + i * 0.05), y: 0.06 },
          size: 0.08 + 0.09 * strength,
          life: 0.26 + 0.12 * strength,
        });
      }
    }
  }

  update(dt) {
    this.strokes.begin();
    for (const puff of this.items) {
      puff.age += dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.vx *= Math.exp(-dt * 5);
      puff.vy *= Math.exp(-dt * 5);
      const t = Math.min(puff.age / puff.life, 1);
      // A curl that opens up as it grows, thins and is wiped away from its tail.
      const radius = puff.size * (0.45 + 0.75 * (1 - (1 - t) ** 2));
      const from = 0.3 + t * 2.6;
      const to = 0.3 + 1.2 + Math.min(1, t * 3) * 2.6;
      const points = [];
      for (let i = 0; i <= 10; i++) {
        const a = from + ((to - from) * i) / 10;
        points.push({ x: puff.x + Math.cos(a) * radius * puff.spin, y: puff.y + Math.sin(a) * radius });
      }
      const width = 0.045 * (1 - t) ** 0.7;
      this.strokes.line(points, (k) => width * (0.35 + 0.65 * k), INK);
    }
    this.items = this.items.filter((puff) => puff.age < puff.life);
    this.strokes.end();
  }

  dispose() {
    this.strokes.dispose();
  }
}
