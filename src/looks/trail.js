import * as THREE from 'three';
import { page } from '../art/page.js';
import { INK } from '../art/palette.js';
import { InkStrokes } from '../player/inkStrokes.js';

const EVERY = 0.62; // metres between two of them
const SLOWEST = 4; // metres per second. Slower than that nothing comes off
const MOST = 26;
// On the page: over the colour of the ground, but under every line. So they never cover spikes or drawings.
const DEPTH = 0.006;
const FLAT = 0.01;

const color = (hex) => new THREE.Color(hex);
const BLACK = color(INK);

const star = (r) => Array.from({ length: 11 }, (_, i) => polar(Math.PI / 2 + (i / 5) * Math.PI, i % 2 ? r * 0.45 : r));
const polar = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
const loop = (points) => [...points, points[0]];

/**
 * What comes off the player as they run. `shapes` are filled one after the other, each with a thin
 * line around it, and `lines` are drawn on top. All are for a size of 1.
 */
const KINDS = {
  crumbs: {
    life: 0.75, size: [0.05, 0.085], fall: 5, spin: 5, up: 1.1,
    lines: [{ points: [{ x: -1, y: -0.2 }, { x: -0.4, y: 0.35 }, { x: 0.3, y: 0.3 }, { x: 1, y: -0.3 }], width: 0.75, colors: [0xf27f9f, 0xe56a8d, 0xf79bb4] }],
  },
  stars: {
    life: 0.8, size: [0.09, 0.15], fall: 1.2, spin: 4, up: 0.7,
    shapes: [{ points: star(1), colors: [0xffc928, 0xffc928, 0xff9a3c, 0x7fc8f5] }],
  },
  planes: {
    life: 1.05, size: [0.14, 0.18], fall: 0.5, spin: 0, up: 0.5, glides: true,
    shapes: [
      { points: loop([{ x: 1.1, y: 0.1 }, { x: -1, y: 0.6 }, { x: -0.55, y: 0.05 }]), colors: [0xfffefa] },
      { points: loop([{ x: 1.1, y: 0.1 }, { x: -0.55, y: 0.05 }, { x: -0.6, y: -0.5 }]), colors: [0xcfe0f2] },
    ],
  },
};
for (const { shapes = [], lines = [] } of Object.values(KINDS)) {
  for (const part of [...shapes, ...lines]) part.colors = part.colors.map(color);
}

/** Little things that fly off the player as they run and jump, and are gone in a second. */
export class Trail {
  constructor() {
    this.strokes = new InkStrokes({ capacity: 9000 });
    this.mesh = this.strokes.mesh;
    this.mesh.position.z = DEPTH;
    this.mesh.scale.z = FLAT;
    this.clear();
  }

  clear() {
    this.items = [];
    this.last = null;
    this.walked = 0;
    this.count = 0;
  }

  /**
   * @param kind what comes off, or undefined for nothing
   * @param feet where the player is now, or null while they are gone
   */
  update(dt, kind, feet) {
    this.#shed(dt, KINDS[kind], feet);
    this.strokes.begin();
    this.items = this.items.filter((item) => this.#move(item, dt));
    this.strokes.end();
  }

  #shed(dt, kind, feet) {
    const { last } = this;
    if (!feet || !dt) {
      if (!feet) this.last = null;
      return;
    }
    this.last = { ...feet };
    if (!last || !kind) return;
    const dx = feet.x - last.x;
    const dy = feet.y - last.y;
    const moved = Math.hypot(dx, dy);
    // Further than that in one frame, and they were moved.
    if (moved < SLOWEST * dt || moved > 1.5) return;
    this.walked += moved;
    if (this.walked < EVERY) return;
    this.walked = 0;
    const [least, most] = kind.size;
    const n = this.count++;
    this.items.push({
      kind, n,
      x: feet.x - (dx / moved) * 0.3, y: feet.y + 0.3 + Math.random() * 0.75,
      vx: (dx / dt) * 0.16, vy: (dy / dt) * 0.1 + kind.up * (0.5 + Math.random()),
      size: least + Math.random() * (most - least),
      way: Math.sign(dx) || 1,
      angle: kind.glides ? 0 : Math.random() * 6,
      spin: kind.spin * (Math.random() * 2 - 1),
      age: 0,
    });
    if (this.items.length > MOST) this.items.shift();
  }

  #move(item, dt) {
    const { kind, n, way } = item;
    item.age += dt;
    const t = item.age / kind.life;
    if (t >= 1) return false;
    item.vx *= Math.exp(-dt * 2);
    item.vx += page.down.value.x * kind.fall * dt;
    item.vy += page.down.value.y * kind.fall * dt;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.angle += item.spin * dt;
    const angle = kind.glides ? Math.atan2(item.vy, 1.5) + Math.sin(item.age * 9 + n) * 0.2 : item.angle;
    // It pops up, and shrinks away.
    const size = item.size * Math.min(1, t * 9) * Math.min(1, (1 - t) * 2.6);
    const place = ({ x, y }) => ({
      x: item.x + (x * Math.cos(angle) - y * Math.sin(angle)) * size * way,
      y: item.y + (x * Math.sin(angle) + y * Math.cos(angle)) * size,
    });
    const pick = (colors) => colors[n % colors.length];
    for (const { points, colors } of kind.shapes ?? []) {
      const path = points.map(place);
      const middle = { x: path.slice(1).reduce((sum, p) => sum + p.x, 0) / (path.length - 1), y: path.slice(1).reduce((sum, p) => sum + p.y, 0) / (path.length - 1) };
      this.strokes.fan(middle, path, pick(colors));
      this.strokes.line(path, () => size * 0.2, BLACK, true);
    }
    for (const { points, width, colors } of kind.lines ?? []) {
      const path = points.map(place);
      this.strokes.line(path, () => size * (width + 0.4), BLACK);
      this.strokes.line(path, () => size * width, pick(colors));
    }
    return true;
  }

  dispose() {
    this.strokes.dispose();
  }
}
