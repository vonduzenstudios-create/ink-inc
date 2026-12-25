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
const ring = (r, count = 14) => loop(Array.from({ length: count }, (_, i) => polar((i / count) * Math.PI * 2, r)));
const at = (points) => points.map(([x, y]) => ({ x, y }));
const heart = at([[0, -1], [0.75, -0.2], [0.95, 0.3], [0.75, 0.75], [0.35, 0.8], [0, 0.4], [-0.35, 0.8], [-0.75, 0.75], [-0.95, 0.3], [-0.75, -0.2]]);
const petals = Array.from({ length: 31 }, (_, i) => polar((i / 30) * Math.PI * 2, 0.78 + 0.27 * Math.cos((i / 30) * Math.PI * 10)));

const oval = (x, y, rx, ry, count = 12) => loop(Array.from({ length: count }, (_, i) => ({ x: x + Math.cos((i / count) * Math.PI * 2) * rx, y: y + Math.sin((i / count) * Math.PI * 2) * ry })));
const eye = (x, y) => ({ points: at([[x, y - 0.05], [x, y + 0.05]]), width: 0.17, bare: true, colors: [INK] });

/**
 * What comes off the player as they run. `shapes` are filled one after the other, each with a thin
 * line around it, and `lines` are drawn on top. All are for a size of 1. With a `fall` below zero they
 * rise, `glides` keeps them pointing where they go, and `flaps` moves them like wings.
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
  leaves: {
    life: 1.1, size: [0.12, 0.17], fall: 1.1, spin: 5, up: 0.9,
    shapes: [{ points: loop(at([[-1, 0], [-0.45, 0.5], [0.3, 0.45], [1, 0], [0.3, -0.45], [-0.45, -0.5]])), colors: [0xf08a3c, 0xe5484d, 0xffc928, 0xb87a45] }],
    lines: [{ points: at([[-1.35, 0], [0.4, 0]]), width: 0, colors: [INK] }],
  },
  confetti: {
    life: 0.9, size: [0.06, 0.085], fall: 3, spin: 6, up: 2,
    shapes: [{ points: ring(1, 10), colors: [0xff5a4a, 0xffd23f, 0x5cc93f, 0x35b5e8, 0xa25ce0, 0xff7ac2] }],
  },
  bubbles: {
    life: 1.2, size: [0.06, 0.13], fall: -0.9, spin: 0, up: 0.3,
    shapes: [{ points: ring(1), colors: [0xd3effc, 0xe9e2fa, 0xd9f6ea] }],
    lines: [{ points: at([[-0.5, 0.2], [-0.2, 0.5]]), width: 0.18, bare: true, colors: [0xffffff] }],
  },
  hearts: {
    life: 0.95, size: [0.085, 0.13], fall: -0.7, spin: 0.8, up: 0.4, upright: true,
    shapes: [{ points: loop(heart), colors: [0xff5d73, 0xff7ac2, 0xe5484d] }],
  },
  flowers: {
    life: 0.95, size: [0.1, 0.14], fall: 1.4, spin: 3, up: 0.9,
    shapes: [{ points: petals, colors: [0xff9fc4, 0xfffefa, 0xb79bf0, 0x7fc8f5] }, { points: ring(0.32, 8), colors: [0xffc928] }],
  },
  snow: {
    life: 1.2, size: [0.09, 0.13], fall: 0.6, spin: 1.5, up: 0.4,
    lines: [0, 1, 2].map((i) => ({ points: [polar((i * Math.PI) / 3, 1), polar((i * Math.PI) / 3, -1)], width: 0.2, colors: [0x9fdcf8] })),
  },
  notes: {
    life: 1, size: [0.12, 0.16], fall: -0.6, spin: 0.7, up: 0.5, upright: true,
    lines: [
      { points: at([[0.25, -0.65], [0.25, 0.95], [0.85, 0.45]]), width: 0, colors: [INK] },
      { points: at([[-0.2, -0.75], [0.02, -0.65]]), width: 0.55, colors: [0x3b82f0, 0xa25ce0, 0x2fa99b, 0xff7ac2] },
    ],
  },
  bolts: {
    life: 0.55, size: [0.13, 0.19], fall: 0, spin: 0.6, up: 0.3, upright: true,
    // Two halves, because a fan can't fill the whole zigzag.
    shapes: [
      { points: loop(at([[0.35, 1], [-0.5, -0.1], [-0.02, -0.1], [0.12, 0.2], [0.75, 1]])), colors: [0xffd23f] },
      { points: loop(at([[-0.02, -0.1], [-0.4, -1], [0.55, 0.2], [0.12, 0.2]])), colors: [0xffd23f] },
    ],
  },
  butterflies: {
    life: 1.4, size: [0.14, 0.19], fall: -0.5, spin: 0.8, up: 0.5, upright: true, flaps: true,
    shapes: [-1, 1].flatMap((side) => [
      { points: loop(at([[0, 0.05], [0.35, 0.85], [0.95, 0.9], [0.95, 0.3], [0.5, 0]]).map(({ x, y }) => ({ x: x * side, y }))), colors: [0xff9a3c, 0x7fc8f5, 0xff9fc4, 0xffd23f] },
      { points: loop(at([[0, 0], [0.6, -0.05], [0.7, -0.6], [0.25, -0.75]]).map(({ x, y }) => ({ x: x * side, y }))), colors: [0xffd23f, 0xb79bf0, 0xfffefa, 0xff9a3c] },
    ]),
    lines: [{ points: at([[0, 0.45], [0, -0.45]]), width: 0, colors: [INK] }],
  },
  feathers: {
    life: 1.3, size: [0.13, 0.18], fall: 0.6, spin: 2, up: 0.6,
    shapes: [{ points: loop(at([[-0.9, 0], [-0.4, 0.36], [0.4, 0.4], [1.05, 0.1], [0.4, -0.3], [-0.4, -0.3]])), colors: [0xb87a45, 0xe5484d, 0xf08a3c, 0xffefc9] }],
    lines: [{ points: at([[-1.4, -0.12], [-0.6, 0], [0.5, 0.06]]), width: 0.13, bare: true, colors: [INK] }],
  },
  candycorn: {
    life: 0.95, size: [0.1, 0.13], fall: 2.4, spin: 4, up: 1.4,
    shapes: [
      { points: loop(at([[-0.8, -0.9], [0.8, -0.9], [0.62, -0.3], [-0.62, -0.3]])), colors: [0xffc928] },
      { points: loop(at([[-0.62, -0.3], [0.62, -0.3], [0.38, 0.4], [-0.38, 0.4]])), colors: [0xff8a2e] },
      { points: loop(at([[-0.38, 0.4], [0.38, 0.4], [0.12, 1], [-0.12, 1]])), colors: [0xfffefa] },
    ],
  },
  cookies: {
    life: 1.1, size: [0.13, 0.17], fall: 1.4, spin: 1.5, up: 1, upright: true,
    shapes: [
      { points: loop(at([[-0.28, 0.2], [-0.85, 0.35], [-0.9, 0.02], [-0.3, -0.15], [-0.6, -0.9], [-0.2, -1], [0, -0.55], [0.2, -1], [0.6, -0.9], [0.3, -0.15], [0.9, 0.02], [0.85, 0.35], [0.28, 0.2]])), colors: [0xc98a4f, 0xb87a45] },
      { points: oval(0, 0.6, 0.42, 0.42), colors: [0xc98a4f, 0xb87a45] },
    ],
    lines: [{ points: at([[-0.25, 0.02], [0, -0.06], [0.25, 0.02]]), width: 0.14, bare: true, colors: [0xffffff] }, eye(-0.14, 0.66), eye(0.16, 0.66)],
  },
  chicks: {
    life: 1.2, size: [0.11, 0.15], fall: 1.6, spin: 0.8, up: 1.3, upright: true,
    shapes: [
      { points: loop(at([[0.6, 0.55], [1.15, 0.35], [0.6, 0.15]])), colors: [0xff8a2e] },
      { points: oval(-0.1, -0.35, 0.8, 0.6), colors: [0xffd94a] },
      { points: oval(0.25, 0.4, 0.5, 0.5), colors: [0xffd94a] },
    ],
    lines: [eye(0.42, 0.5), { points: at([[-0.55, -0.2], [-0.25, -0.45], [0.05, -0.25]]), width: 0.15, bare: true, colors: [INK] }],
  },
  bats: {
    life: 1.3, size: [0.15, 0.2], fall: -0.7, spin: 0.6, up: 0.6, upright: true, flaps: true,
    shapes: [
      ...[-1, 1].map((side) => ({ points: loop(at([[0, 0.3], [0.55, 0.65], [1.2, 0.35], [0.95, -0.25], [0.7, -0.02], [0.4, -0.3], [0, -0.2]]).map(({ x, y }) => ({ x: x * side, y }))), colors: [0x8d5be0, 0x6f5aa8] })),
      { points: loop(at([[-0.25, 0.65], [-0.1, 0.42], [0.1, 0.42], [0.25, 0.65], [0.28, 0.1], [0, -0.5], [-0.28, 0.1]])), colors: [0x8d5be0, 0x6f5aa8] },
    ],
  },
  ghosts: {
    life: 1.4, size: [0.13, 0.18], fall: -0.8, spin: 0.7, up: 0.3, upright: true,
    shapes: [{ points: loop(at([[-0.65, -0.85], [-0.33, -0.55], [0, -0.85], [0.33, -0.55], [0.65, -0.85], [0.65, 0.3], [0.42, 0.8], [0, 1], [-0.42, 0.8], [-0.65, 0.3]])), colors: [0xe4ecfb, 0xefe6fb] }],
    lines: [eye(-0.18, 0.35), eye(0.26, 0.35)],
  },
  socks: {
    life: 1, size: [0.12, 0.16], fall: 2.2, spin: 4, up: 1.5,
    shapes: [
      { points: loop(at([[-0.55, 0.6], [0.15, 0.6], [0.15, -0.1], [0.8, -0.4], [0.85, -0.8], [0.4, -0.95], [-0.35, -0.65], [-0.6, -0.2]])), colors: [0x4c9be8, 0xe5484d, 0x5cc93f, 0xffc928] },
      { points: loop(at([[-0.6, 0.6], [0.2, 0.6], [0.2, 1], [-0.6, 1]])), colors: [0xfffefa] },
    ],
  },
  popcorn: {
    life: 0.9, size: [0.075, 0.11], fall: 4, spin: 5, up: 2.2,
    shapes: [
      { points: loop(Array.from({ length: 24 }, (_, i) => polar((i / 24) * Math.PI * 2, 0.85 + 0.2 * Math.cos((i / 24) * Math.PI * 8)))), colors: [0xfff3c4, 0xffe99a] },
      { points: oval(0.15, -0.1, 0.3, 0.26, 8), colors: [0xffc04a] },
    ],
  },
  bones: {
    life: 0.95, size: [0.12, 0.16], fall: 2.6, spin: 5, up: 1.4,
    shapes: [{ points: loop(at([[-0.6, 0.2], [0.6, 0.2], [0.72, 0.5], [1.02, 0.45], [1.08, 0.15], [0.92, 0], [1.08, -0.15], [1.02, -0.45], [0.72, -0.5], [0.6, -0.2], [-0.6, -0.2], [-0.72, -0.5], [-1.02, -0.45], [-1.08, -0.15], [-0.92, 0], [-1.08, 0.15], [-1.02, 0.45], [-0.72, 0.5]])), colors: [0xf3ead6] }],
  },
  fishes: {
    life: 1.15, size: [0.13, 0.18], fall: 0.6, spin: 0, up: 0.7, glides: true,
    shapes: [
      { points: loop(at([[-0.5, 0], [-1.2, 0.55], [-1.05, 0], [-1.2, -0.55]])), colors: [0xff8a3c, 0x35b5e8, 0xffc928, 0xff7ac2] },
      { points: oval(0.15, 0, 0.85, 0.52, 14), colors: [0xff8a3c, 0x35b5e8, 0xffc928, 0xff7ac2] },
    ],
    lines: [eye(0.6, 0.12), { points: at([[0.1, 0.36], [0.24, 0], [0.1, -0.36]]), width: 0.13, bare: true, colors: [INK] }],
  },
  jellyfish: {
    life: 1.5, size: [0.13, 0.18], fall: -0.9, spin: 0.5, up: 0.3, upright: true,
    lines: [-0.45, 0, 0.45].map((x) => ({ points: at([[x, 0], [x + 0.13, -0.45], [x - 0.08, -1]]), width: 0.17, bare: true, colors: [0xff9fc4, 0xb79bf0, 0x7fc8f5] })),
    shapes: [{ points: loop(at([[-0.8, -0.05], [-0.4, 0.08], [0, -0.05], [0.4, 0.08], [0.8, -0.05], [0.7, 0.5], [0.38, 0.85], [0, 0.97], [-0.38, 0.85], [-0.7, 0.5]])), colors: [0xff9fc4, 0xb79bf0, 0x7fc8f5] }],
  },
  planets: {
    life: 1.3, size: [0.11, 0.17], fall: 0, spin: 0.8, up: 0.5, upright: true,
    shapes: [{ points: oval(0, 0, 0.68, 0.68, 16), colors: [0xffb05a, 0x7fc8f5, 0xf2748c, 0x8fd66a] }],
    lines: [{ points: at([[-0.66, 0.02], [-1.15, -0.3], [-0.6, -0.42], [0.2, -0.2], [0.95, 0.2], [1.15, 0.45], [0.62, 0.32]]), width: 0.16, colors: [0xffefc9, 0xfffefa, 0xffd23f, 0xb79bf0] }],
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
      angle: kind.glides ? 0 : kind.upright ? Math.random() * 0.6 - 0.3 : Math.random() * 6,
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
    const wide = kind.flaps ? 0.3 + 0.7 * Math.abs(Math.sin(item.age * 13 + n)) : 1;
    const place = ({ x, y }) => ({
      x: item.x + (x * wide * Math.cos(angle) - y * Math.sin(angle)) * size * way,
      y: item.y + (x * wide * Math.sin(angle) + y * Math.cos(angle)) * size,
    });
    const pick = (colors) => colors[n % colors.length];
    for (const { points, colors } of kind.shapes ?? []) {
      const path = points.map(place);
      const middle = { x: path.slice(1).reduce((sum, p) => sum + p.x, 0) / (path.length - 1), y: path.slice(1).reduce((sum, p) => sum + p.y, 0) / (path.length - 1) };
      this.strokes.fan(middle, path, pick(colors));
      this.strokes.line(path, () => size * 0.2, BLACK, true);
    }
    for (const { points, width, colors, bare } of kind.lines ?? []) {
      const path = points.map(place);
      if (!bare) this.strokes.line(path, () => size * (width + 0.4), BLACK);
      if (width) this.strokes.line(path, () => size * width, pick(colors));
    }
    return true;
  }

  dispose() {
    this.strokes.dispose();
  }
}
