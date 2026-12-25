import * as THREE from 'three';
import { lineGeometry, lineMaterial, subdivide } from '../art/lines.js';

const REACH = 2.2; // metres at which a doodle notices the player
const SPACING = 8.5;
const PEN_BLUE = 0x7f97d6;

const ring = (x, y, r, turns = 1, n = 22) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2 * turns + 0.4;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });
const spiral = Array.from({ length: 46 }, (_, i) => {
  const t = i * 0.36;
  return [Math.cos(t) * t * 0.032, Math.sin(t) * t * 0.032];
});
const star = Array.from({ length: 6 }, (_, i) => {
  const t = Math.PI / 2 + (i * Math.PI * 4) / 5;
  return [Math.cos(t) * 0.52, Math.sin(t) * 0.52];
});

// Lines around a middle point. eyes are drawn as dots that look at the player.
const KINDS = [
  { move: 'hop', lines: [ring(0, 0, 0.48), [[-0.22, -0.14], [-0.1, -0.25], [0.1, -0.25], [0.22, -0.14]]], eyes: [[-0.16, 0.1], [0.16, 0.1]] },
  { move: 'spin', lines: [star] },
  {
    move: 'sway',
    lines: [
      [[0, -0.75], [0.05, -0.4], [0, 0]],
      ...[0, 1, 2, 3, 4].map((i) => ring(Math.cos(i * 1.257) * 0.22, 0.12 + Math.sin(i * 1.257) * 0.22, 0.14, 1, 10)),
      ring(0, 0.12, 0.09, 1, 8),
      [[0.03, -0.45], [0.25, -0.35], [0.3, -0.2], [0.03, -0.45]],
    ],
  },
  {
    move: 'hop',
    lines: [
      [[-0.4, -0.35], [-0.45, 0.1], [-0.38, 0.5], [-0.18, 0.28], [0.18, 0.28], [0.38, 0.5], [0.45, 0.1], [0.4, -0.35], [0, -0.48], [-0.4, -0.35]],
      [[-0.1, -0.12], [0, -0.2], [0.1, -0.12]],
      [[-0.25, -0.16], [-0.7, -0.08]], [[0.25, -0.16], [0.7, -0.08]],
      [[-0.25, -0.24], [-0.68, -0.32]], [[0.25, -0.24], [0.68, -0.32]],
    ],
    eyes: [[-0.17, 0.05], [0.17, 0.05]],
  },
  { move: 'spin', lines: [spiral] },
  { move: 'fly', lines: [[[-0.6, 0.1], [0.65, 0.35], [-0.2, -0.45], [-0.12, -0.08], [-0.6, 0.1]], [[-0.12, -0.08], [0.65, 0.35]]] },
];

const snowflake = [0, 1, 2].map((i) => (i * Math.PI) / 3).flatMap((t) => {
  const at = (far, side) => [Math.cos(t) * far - Math.sin(t) * side, Math.sin(t) * far + Math.cos(t) * side];
  return [[at(-0.6, 0), at(0.6, 0)], [at(0.52, 0.16), at(0.34, 0), at(0.52, -0.16)], [at(-0.52, 0.16), at(-0.34, 0), at(-0.52, -0.16)]];
});

const PEN_RED = 0xdc7f88;
const PEN_GREEN = 0x74b48c;

// The same for the pages of a holiday.
const FESTIVE = [
  {
    move: 'hop',
    lines: [
      ring(0, -0.42, 0.42), ring(0, 0.24, 0.28), [[-0.3, 0.45], [0.3, 0.45]], [[-0.19, 0.46], [-0.17, 0.78], [0.17, 0.78], [0.19, 0.46]],
      [[0, 0.22], [0.2, 0.17], [0.01, 0.15]], [[-0.38, -0.25], [-0.72, 0]], [[0.38, -0.25], [0.72, 0]], ring(0, -0.3, 0.03, 1, 5), ring(0, -0.5, 0.03, 1, 5),
    ],
    eyes: [[-0.1, 0.32], [0.1, 0.32]],
  },
  { move: 'spin', lines: snowflake },
  {
    move: 'sway',
    color: PEN_GREEN,
    lines: [
      [[-0.09, -0.75], [-0.09, -0.52], [-0.52, -0.52], [-0.22, -0.14], [-0.38, -0.14], [-0.13, 0.22], [-0.24, 0.22], [0, 0.6], [0.24, 0.22], [0.13, 0.22], [0.38, -0.14], [0.22, -0.14], [0.52, -0.52], [0.09, -0.52], [0.09, -0.75], [-0.09, -0.75]],
      ring(-0.14, -0.35, 0.06, 1, 8), ring(0.14, -0.2, 0.06, 1, 8), ring(-0.02, 0.1, 0.06, 1, 8),
    ],
  },
  {
    move: 'sway',
    color: PEN_RED,
    lines: [
      [[0.12, -0.7], [0.12, 0.3], [0.05, 0.5], [-0.12, 0.58], [-0.3, 0.5], [-0.37, 0.3], [-0.37, 0.18], [-0.19, 0.18], [-0.19, 0.3], [-0.12, 0.4], [-0.06, 0.3], [-0.06, -0.7], [0.12, -0.7]],
      ...[-0.5, -0.25, 0, 0.22].map((y) => [[-0.06, y], [0.12, y + 0.14]]), [[-0.32, 0.44], [-0.17, 0.36]],
    ],
  },
  {
    move: 'hop',
    color: PEN_RED,
    lines: [
      [[-0.48, -0.5], [0.48, -0.5], [0.48, 0.14], [-0.48, 0.14], [-0.48, -0.5]], [[-0.55, 0.14], [0.55, 0.14], [0.55, 0.32], [-0.55, 0.32], [-0.55, 0.14]],
      [[-0.08, -0.5], [-0.08, 0.32]], [[0.08, -0.5], [0.08, 0.32]], [[0, 0.32], [-0.32, 0.6], [-0.38, 0.38], [0, 0.32], [0.32, 0.6], [0.38, 0.38], [0, 0.32]],
    ],
  },
  { move: 'spin', lines: [star] },
];

/** Idle scribbles in the background that react when the player comes near. */
export class Doodles {
  #items = [];
  root = new THREE.Group();

  /** Scatter doodles over the open parts of a level, a little above the ground. */
  place({ RAPIER, world }, bounds, { festive = false } = {}) {
    this.clear();
    const kinds = festive ? FESTIVE : KINDS;
    let kind = Math.abs(Math.round(bounds.right)) % kinds.length;
    for (let x = bounds.left + 5.5; x < bounds.right - 2; x += SPACING) {
      const ray = new RAPIER.Ray({ x, y: bounds.top - 1 }, { x: 0, y: -1 });
      const hit = world.castRay(ray, bounds.top - bounds.bottom, true, RAPIER.QueryFilterFlags.ONLY_FIXED);
      if (!hit || hit.timeOfImpact < 3) continue;
      const y = bounds.top - 1 - hit.timeOfImpact + 1.9 + 1.1 * Math.abs(Math.sin(x * 1.7));
      const room = new RAPIER.Ball(0.9);
      if (world.intersectionWithShape({ x, y }, 0, room, RAPIER.QueryFilterFlags.ONLY_FIXED)) continue;
      this.#add(kinds[kind++ % kinds.length], x, y);
    }
  }

  #add({ move, lines, eyes = [], color = PEN_BLUE }, x, y) {
    const group = new THREE.Group();
    group.position.set(x, y, -8);
    const draw = (points, width) => {
      const line = subdivide(points.map(([px, py]) => ({ x: px, y: py })), 0.2, false);
      const mesh = new THREE.Mesh(lineGeometry(line, width), lineMaterial(color));
      group.add(mesh);
      return mesh;
    };
    for (const line of lines) draw(line, 0.045);
    const dots = eyes.map(([px, py]) => {
      const mesh = draw([[0, -0.02], [0, 0.02]], 0.1);
      mesh.position.set(px, py, 0);
      return { mesh, x: px, y: py };
    });
    this.root.add(group);
    this.#items.push({ group, move, dots, x, y, side: 1, excited: 0, clock: 0 });
  }

  /** dt is game time, so doodles slow down with the world. */
  update(dt, player) {
    for (const item of this.#items) {
      const dx = player.x - item.x;
      const dy = player.y - item.y;
      const near = Math.hypot(dx, dy * 0.7) < REACH;
      if (near && item.excited < 0.05) {
        item.side = Math.sign(dx) || 1;
        item.clock = 0;
      }
      item.excited += ((near ? 1 : 0) - item.excited) * (1 - Math.exp(-dt * (near ? 12 : 1.6)));
      item.clock += dt;
      const { group, excited: e, clock: t, side } = item;
      if (item.move === 'hop') {
        const jump = Math.abs(Math.sin(t * 7.5));
        group.position.y = item.y + jump * 0.45 * e;
        // Squash on landing, stretch in the air.
        const stretch = (jump - 0.4) * 0.22 * e;
        group.scale.set(1 - stretch, 1 + stretch, 1);
      } else if (item.move === 'spin') {
        group.rotation.z += -side * dt * 9 * e;
        group.scale.setScalar(1 + 0.22 * e);
      } else if (item.move === 'sway') {
        // Bends away as if the player's run made a breeze.
        group.rotation.z = side * e * (0.35 + 0.2 * Math.sin(t * 9));
      } else {
        const loop = Math.min(1, t / 1.3);
        const a = (1 - (1 - loop) ** 2) * Math.PI * 2;
        const flying = e > 0.02 ? 1 : 0;
        group.position.x = item.x + Math.sin(a) * 1.1 * flying;
        group.position.y = item.y + (1 - Math.cos(a)) * 0.6 * flying;
        group.rotation.z = a * flying;
      }
      const far = Math.hypot(dx, dy) || 1;
      for (const { mesh, x, y } of item.dots) {
        const look = 0.07 * Math.min(1, 6 / far);
        mesh.position.set(x + (dx / far) * look, y + (dy / far) * look, 0);
      }
    }
  }

  clear() {
    for (const { group } of this.#items) {
      group.removeFromParent();
      group.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
    this.#items = [];
  }
}
