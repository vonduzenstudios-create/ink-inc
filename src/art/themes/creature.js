import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../lines.js';
import { INK } from '../palette.js';

const SKIN = 0x8fcf6a;
const SPARK = 0x9fe8ff;
const DEPTH = -2.2;

const at = (list) => list.map(([x, y]) => ({ x, y }));

/**
 * The creature of a mad scientist, strapped to a board that stands at (x, y), between two coils. When everything
 * it needs has been brought to it, lightning strikes and it wakes up.
 */
export function creatureArt({ x, y }) {
  const group = new THREE.Group();
  const add = (parent, geometry, color, z) => {
    const mesh = new THREE.Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    parent.add(mesh);
    return mesh;
  };
  const stroke = (parent, list, width, color, z) => add(parent, lineGeometry(at(list), width), color, z);

  group.add(outlinedShape(at([[-1.5, 0], [1.5, 0], [1.5, 5.6], [-1.5, 5.6]]), 0x8a6a4a, { fill: 0xb08a62, line: 0.13, inner: 0.05, gap: 0.16 }));
  const body = new THREE.Group();
  body.position.z = 0.05;
  group.add(body);
  for (const side of [-1, 1]) {
    stroke(body, [[side * 0.4, 0.2], [side * 0.36, 1.7]], 0.62, INK, 0);
    stroke(body, [[side * 0.4, 0.2], [side * 0.36, 1.7]], 0.46, 0x55608a, 0.01);
    stroke(body, [[side * 0.85, 3.5], [side * 1.08, 2.1]], 0.46, INK, 0);
    stroke(body, [[side * 0.85, 3.5], [side * 1.08, 2.4]], 0.32, 0x4c4460, 0.01);
    stroke(body, [[side * 1.07, 2.2], [side * 1.09, 2.05]], 0.32, SKIN, 0.012);
  }
  const coat = outlinedShape(at([[-0.72, 1.6], [0.72, 1.6], [0.95, 3.75], [-0.95, 3.75]]), 0x4c4460, { fill: 0x6a5f86, line: 0.11, inner: 0.04, gap: 0.12 });
  coat.position.z = 0.02;
  body.add(coat);
  stroke(body, [[0, 3.7], [0, 1.7]], 0.05, INK, 0.05);

  const head = new THREE.Group();
  head.position.set(0, 3.8, 0.08);
  body.add(head);
  for (const side of [-1, 1]) {
    stroke(head, [[side * 0.5, 0.12], [side * 0.82, 0.12]], 0.2, INK, -0.02);
    stroke(head, [[side * 0.5, 0.12], [side * 0.78, 0.12]], 0.09, 0xb9c2cc, -0.01);
  }
  head.add(outlinedShape(at([[-0.5, -0.12], [0.5, -0.12], [0.62, 0.5], [0.6, 1.25], [-0.6, 1.25], [-0.62, 0.5]]), SKIN, { fill: 0xa8dd86, line: 0.1, inner: 0.04, gap: 0.1 }));
  add(head, fillGeometry(at([[-0.62, 0.98], [-0.45, 0.88], [-0.25, 1], [-0.05, 0.86], [0.18, 1], [0.38, 0.86], [0.62, 0.98], [0.62, 1.34], [-0.62, 1.34]])), INK, 0.03);
  stroke(head, [[0.18, 0.92], [0.42, 0.74]], 0.04, INK, 0.04); // stitches
  for (const k of [0.2, 0.5, 0.8]) stroke(head, [[0.18 + 0.24 * k - 0.05, 0.92 - 0.18 * k - 0.07], [0.18 + 0.24 * k + 0.05, 0.92 - 0.18 * k + 0.07]], 0.035, INK, 0.04);
  const shut = new THREE.Group();
  const open = new THREE.Group();
  for (const side of [-1, 1]) {
    stroke(shut, [[side * 0.4, 0.55], [side * 0.26, 0.5], [side * 0.13, 0.55]], 0.06, INK, 0.04);
    stroke(open, [[side * 0.27, 0.56], [side * 0.271, 0.56]], 0.32, INK, 0.04);
    stroke(open, [[side * 0.27, 0.56], [side * 0.271, 0.56]], 0.24, 0xfff2a8, 0.05);
    stroke(open, [[side * 0.27, 0.54], [side * 0.271, 0.54]], 0.1, INK, 0.06);
  }
  stroke(shut, [[-0.2, 0.14], [0.2, 0.14]], 0.06, INK, 0.04);
  add(open, fillGeometry(at([[-0.28, 0.24], [-0.12, 0.03], [0.12, 0.03], [0.28, 0.24]])), INK, 0.04);
  for (const px of [-0.13, 0.08]) stroke(open, [[px, 0.2], [px, 0.16]], 0.09, 0xffffff, 0.05);
  open.visible = false;
  head.add(shut, open);

  // Straps, and a coil on each side.
  for (const py of [1.1, 2.7]) {
    stroke(group, [[-1.4, py], [1.4, py]], 0.24, INK, 0.12);
    stroke(group, [[-1.4, py], [1.4, py]], 0.12, 0xc98a4a, 0.13);
  }
  const tips = [-1, 1].map((side) => {
    const cx = side * 2.5;
    stroke(group, [[cx, 0], [cx, 5]], 0.2, INK, 0);
    for (let i = 0; i < 9; i++) stroke(group, [[cx - 0.4, 0.8 + i * 0.42], [cx + 0.4, 0.95 + i * 0.42]], 0.12, 0xd98a3a, 0.02);
    stroke(group, [[cx, 5.2], [cx + 0.001, 5.2]], 0.74, INK, 0.03);
    stroke(group, [[cx, 5.2], [cx + 0.001, 5.2]], 0.54, 0xb9c2cc, 0.04);
    return [cx, 5.2];
  });

  const bolts = Array.from({ length: 3 }, () => {
    const glow = stroke(group, [[0, 0], [1, 0]], 0.16, SPARK, 1);
    const core = stroke(group, [[0, 0], [1, 0]], 0.06, 0xffffff, 1.01);
    return [glow, core];
  });
  const strike = (pair, from, to) => {
    const n = 7;
    const list = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const off = i % n ? (Math.random() - 0.5) * 0.7 : 0;
      return [from[0] + (to[0] - from[0]) * t + off * 0.4, from[1] + (to[1] - from[1]) * t + off];
    });
    pair.forEach((mesh, i) => {
      mesh.geometry.dispose();
      mesh.geometry = lineGeometry(at(list), i ? 0.06 : 0.17);
    });
  };
  group.position.set(x, y, DEPTH);

  let time = 0;
  let due = 0;
  let awake = 0; // seconds since it woke up
  return {
    group,
    render(dt, player, isOpen) {
      time += dt;
      awake = isOpen ? awake + dt : 0;
      const isStruck = isOpen && awake < 1.6;
      due -= dt;
      if (due <= 0 && dt > 0) {
        due = isStruck ? 0.05 : 0.09;
        // Now and then a spark leaps from coil to coil, until lightning strikes the creature itself.
        const isSparking = isStruck || (time % 3.4) < 0.4;
        bolts.forEach((pair, i) => {
          for (const mesh of pair) mesh.visible = isSparking && (isStruck || i === 0);
          if (isSparking) strike(pair, tips[i % 2], isStruck ? [0, 4.6] : tips[1]);
        });
      }
      const wakes = isOpen && awake > 0.9;
      shut.visible = !wakes;
      open.visible = wakes;
      const shakes = isStruck ? 0.05 : 0;
      body.position.x = shakes * Math.sin(time * 71);
      head.rotation.z = wakes ? 0.12 * Math.sin(time * 5) : 0.1;
      if (wakes) head.position.y = 3.8 + 0.05 * Math.abs(Math.sin(time * 5));
    },
  };
}
