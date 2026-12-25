import * as THREE from 'three';
import { sign } from '../core/locks.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from './lines.js';
import { INK } from './palette.js';

const PUMPKIN = 0xf08a24;
const STEM = 0x5f8a3a;
const WAX = 0xf6ead0;
const GLOW = 0xffe27a;
const COLD = 0x3a2433;

const circle = (cx, cy, rx, ry = rx, n = 24) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((t) => ({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry }));
const add = (group, geometry, material, z) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = z;
  group.add(mesh);
  return mesh;
};

/** Triangles for eyes and a nose, and a grin with teeth, for a pumpkin that is 2 wide and 2 high. */
export const FACE = [
  [[-0.62, 0.1], [-0.18, 0.1], [-0.36, 0.52]],
  [[0.18, 0.1], [0.62, 0.1], [0.36, 0.52]],
  [[-0.1, -0.12], [0.1, -0.12], [0, 0.08]],
  [[-0.68, -0.18], [-0.45, -0.32], [-0.33, -0.2], [-0.16, -0.38], [0, -0.26], [0.16, -0.38], [0.33, -0.2], [0.45, -0.32], [0.68, -0.18], [0.36, -0.62], [0.2, -0.5], [0, -0.68], [-0.2, -0.5], [-0.36, -0.62]],
];

/** Draw a carved face of w by h in the middle of a pumpkin. Gives the materials that shine from inside. */
export function carve(group, w, h, z = 0.03, color = GLOW) {
  const inside = lineMaterial(color);
  for (const hole of FACE) {
    const points = hole.map(([x, y]) => ({ x: x * w, y: y * h }));
    add(group, fillGeometry(points), inside, z);
    add(group, lineGeometry(points, 0.055, { closed: true }), lineMaterial(INK), z + 0.002);
  }
  return inside;
}

/** The ribs of a pumpkin of half its width and height. */
export function ribs(group, a, b, z = 0.012) {
  for (const k of [-0.62, -0.24, 0.24, 0.62]) {
    const rib = Array.from({ length: 11 }, (_, i) => -1.25 + (i / 10) * 2.5).map((t) => ({ x: k * a * Math.cos(t) * 1.05, y: Math.sin(t) * b * 0.96 }));
    add(group, lineGeometry(rib, 0.05), lineMaterial(0xc4601a), z);
  }
}

/** A fire on the ground that burns in a jack-o'-lantern or on a candle. isLit() tells whether it does now. */
export function lampArt({ x, y, w, lamp, lock }, isLit) {
  const group = new THREE.Group();
  let shining = [];
  if (lamp === 'candle') {
    const half = Math.min(0.2, w * 0.3);
    const wax = outlinedShape([{ x: -half, y: 0.02 }, { x: half, y: 0.02 }, { x: half, y: 0.4 }, { x: half * 0.3, y: 0.46 }, { x: -half, y: 0.42 }], WAX, { fill: WAX, line: 0.08, inner: 0.03, gap: 0.06 });
    group.add(wax);
    add(group, lineGeometry([{ x: 0, y: 0.42 }, { x: 0.02, y: 0.58 }], 0.05), lineMaterial(INK), 0.03);
    add(group, lineGeometry([{ x: -half - 0.16, y: 0.04 }, { x: half + 0.16, y: 0.04 }], 0.12), lineMaterial(INK), 0.03);
  } else {
    const [a, b] = [w * 0.62, Math.min(0.5, w * 0.48)];
    const shell = outlinedShape(circle(0, 0, a, b, 32), PUMPKIN, { movable: true, line: 0.11, inner: 0.04, gap: 0.1 });
    ribs(shell, a, b);
    add(shell, lineGeometry([{ x: -0.04, y: b }, { x: 0.05, y: b + 0.16 }], 0.14), lineMaterial(INK), -0.01);
    add(shell, lineGeometry([{ x: -0.03, y: b }, { x: 0.05, y: b + 0.14 }], 0.07), lineMaterial(STEM), 0.0);
    shell.position.y = b;
    shining = [carve(shell, a, b)];
    group.add(shell);
  }
  if (lock) {
    const mark = sign(lock, 0.2);
    mark.position.set(w * 0.5 + 0.35, 0.3, 0.05);
    group.add(mark);
  }
  group.position.set(x, y, 1.2);
  // It is looked at for every frame that is drawn, so there is nobody to tell it.
  const [lit, cold] = [new THREE.Color(GLOW), new THREE.Color(COLD)];
  const [first] = group.children;
  first.children[0].onBeforeRender = () => {
    for (const { uniforms } of shining) uniforms.color.value.copy(isLit() ? lit : cold);
  };
  return group;
}
