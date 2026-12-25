import * as THREE from 'three';
import { ring } from '../../visuals/doodleShapes.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../lines.js';
import { APPLE, DOOR, GRASS, INK } from '../palette.js';

const PUMPKIN = 0xf08a32;
const BROWN = 0xb5703c;
const LEAVES = [PUMPKIN, APPLE, DOOR, BROWN];
const AREA = { width: 44, height: 26 }; // metres in which the leaves drift, around the view
const DRIFTING = 26;

const arc = (cx, cy, a, b, from, long, n = 14) => Array.from({ length: n + 1 }, (_, i) => from + (long * i) / n).map((t) => [cx + Math.cos(t) * a, cy + Math.sin(t) * b]);
const points = (list, k = 1) => list.map(([x, y]) => ({ x: x * k, y: y * k }));

/** Half of a leaf's edge, from its stem to its tip. */
const HALF = [[0.05, -0.42], [0.34, -0.5], [0.3, -0.24], [0.62, -0.12], [0.42, 0.08], [0.5, 0.42], [0.24, 0.32], [0.16, 0.58]];
const LEAF = [...HALF, [0, 0.8], ...HALF.map(([x, y]) => [-x, y]).toReversed()];

const add = (art, geometry, color, z) => {
  const mesh = new THREE.Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  art.add(mesh);
  return mesh;
};

function leafArt(size, color) {
  const art = new THREE.Group();
  add(art, fillGeometry(points(LEAF, size)), color, 0);
  add(art, lineGeometry(points(LEAF, size), 0.05, { closed: true, sides: 6 }), INK, 0.01);
  add(art, lineGeometry(points([[0, -0.85], [0, 0.45]], size), 0.045, { sides: 6 }), INK, 0.011);
  return art;
}

/** Leaves that sway down behind everything, the same ones wherever the view goes. */
function drift(startAt) {
  const group = new THREE.Group();
  const leaves = Array.from({ length: DRIFTING }, (_, i) => {
    const art = leafArt(0.2 + 0.16 * ((i * 0.37) % 1), LEAVES[i % LEAVES.length]);
    art.position.z = -6.5 + i * 0.02;
    group.add(art);
    return { art, x: ((i * 0.61803) % 1) * AREA.width, y: ((i * 0.75488) % 1) * AREA.height, falls: 0.8 + 0.7 * ((i * 0.569) % 1), phase: i * 1.9 };
  });
  let time = 0;
  const wrap = (v, size) => ((v % size) + size) % size;
  const render = (dt, player = startAt) => {
    time += dt;
    for (const { art, x, y, falls, phase } of leaves) {
      const sway = Math.sin(time * 1.3 * falls + phase);
      art.position.x = player.x - AREA.width / 2 + wrap(x + time * 0.7 + 0.8 * sway - player.x, AREA.width);
      art.position.y = player.y - AREA.height / 2 + wrap(y - time * falls * 1.2 - player.y, AREA.height);
      art.rotation.z = phase + 0.9 * sway;
      art.scale.x = 0.35 + 0.65 * Math.abs(Math.cos(time * 0.8 * falls + phase));
    }
  };
  render(0);
  return { group, render };
}

/** A string of paper pennants along the wall of a room. */
function pennants({ left, right, top }) {
  const group = new THREE.Group();
  const y = top - 2.2;
  const APART = 9;
  const count = Math.max(1, Math.round((right - left) / APART));
  const wide = (right - left) / count;
  for (let i = 0; i < count; i++) {
    const at = (t) => [left + (i + t) * wide, y - 4 * t * (1 - t) * 1.1];
    add(group, lineGeometry(points(Array.from({ length: 13 }, (_, k) => at(k / 12))), 0.06), INK, 0);
    for (let k = 0; k < 7; k++) {
      const [[ax, ay], [bx, by]] = [at((k + 0.62) / 7.6), at((k + 1.3) / 7.6)];
      const flag = points([[ax, ay], [(ax + bx) / 2, (ay + by) / 2 - 0.95], [bx, by]]);
      add(group, fillGeometry(flag), LEAVES[(i * 7 + k) % 4], 0.01);
      add(group, lineGeometry(flag, 0.055, { closed: true }), INK, 0.02);
    }
  }
  group.position.z = -5.5;
  return group;
}

/** Hide what a shape looks like otherwise, and draw something else. */
const instead = (art, ...parts) => {
  for (const child of art.children) child.visible = false;
  art.add(...parts);
};

const COSTUMES = {
  /** Ribs, and a short green stem. */
  pumpkin(art, { r }) {
    const rib = (list, width, color, z) => add(art, lineGeometry(points(list, r), width), color, z);
    for (const x of [-0.58, 0, 0.58]) rib(x ? arc(0, 0, x, 0.84, -Math.PI / 2, Math.PI) : [[0, -0.8], [0, 0.72]], 0.055, INK, 0.014);
    rib([[0, 0.86], [0.02, 1.1], [0.16, 1.24]], r * 0.3, INK, 0.02);
    rib([[0, 0.86], [0.02, 1.1], [0.16, 1.24]], r * 0.17, GRASS, 0.022);
    rib(arc(0, 0, 0.72, 0.72, 2.2, 0.55, 5), 0.07, 0xffffff, 0.024);
  },
  /** A plum or a gourd: a crease down its side, a stem and a leaf. */
  fruit(art, { r }) {
    add(art, lineGeometry(points(arc(0.5, 0.1, 0.62, 0.95, 2.1, 2, 8), r), 0.05), INK, 0.014);
    add(art, lineGeometry(points([[0, 0.92], [0.06, 1.25]], r), 0.1), INK, 0.02);
    const leaf = points([[0.05, 1.05], [0.38, 1], [0.66, 1.2], [0.36, 1.3]], r);
    add(art, fillGeometry(leaf), GRASS, 0.022);
    add(art, lineGeometry(leaf, 0.05, { closed: true }), INK, 0.023);
    add(art, lineGeometry(points(arc(0, 0, 0.7, 0.7, 2.3, 0.5, 5), r), 0.07), 0xffffff, 0.024);
  },
  /** A slice of toast on its side: a brown crust, and butter that runs over its edge. */
  toast(art, { w, h, color }) {
    const [a, b] = [w / 2, h / 2];
    const round = Math.min(0.3, b * 0.5);
    const corner = (x, y, from) => arc(x, y, round, round, from, Math.PI / 2, 4);
    const edge = [...corner(a - round, b - round, 0), ...corner(-a + round, b - round, Math.PI / 2), ...corner(-a + round, -b + round, Math.PI), ...corner(a - round, -b + round, Math.PI * 1.5)];
    const slice = outlinedShape(points(edge), color, { movable: true, line: 0.14, inner: 0.05, gap: 0.14 });
    const crumb = add(slice, fillGeometry(points([[-a + 0.34, -b + 0.3], [a - 0.34, -b + 0.3], [a - 0.34, b - 0.3], [-a + 0.34, b - 0.3]])), 0xf8e2b0, 0.012);
    for (let i = 0; i < 9; i++) add(slice, lineGeometry(points([[-a + 0.6 + ((w - 1.2) * i) / 8, 0.22 * Math.sin(i * 2.6) - 0.05]]), 0.09), color, 0.014);
    const butter = points([[-0.95, b - 0.02], [-0.9, b - 0.42], [-0.55, b - 0.3], [-0.25, b - 0.62], [0.1, b - 0.32], [0.55, b - 0.5], [0.9, b - 0.02]]);
    add(slice, fillGeometry(butter), DOOR, 0.026);
    add(slice, lineGeometry(butter, 0.06, { closed: true }), INK, 0.027);
    crumb.renderOrder = 0;
    instead(art, slice);
  },
  /** Dry corn stalks in a bundle, with a rope around it. */
  stalks(art, { w, h, color }) {
    const [a, b] = [w / 2 - 0.1, h / 2 - 0.08];
    for (let i = 0; i < 4; i++) {
      const x = -a + 0.12 + ((2 * a - 0.24) * i) / 3;
      add(art, lineGeometry(points([[x, -b], [x + 0.05 * Math.sin(i * 3), 0], [x, b]]), 0.05), BROWN, 0.012);
      const y = -b * 0.62 + ((i * 1.7) % 3) * b * 0.55;
      const cob = points(arc(x + (i % 2 ? -0.14 : 0.14), y, 0.14, 0.36, 0, Math.PI * 2, 14).slice(0, -1));
      add(art, fillGeometry(cob), DOOR, 0.016);
      add(art, lineGeometry(cob, 0.05, { closed: true }), INK, 0.017);
      add(art, lineGeometry(points([[x, y - 0.5], [x + (i % 2 ? -0.3 : 0.3), y - 0.12]]), 0.12), GRASS, 0.018);
    }
    for (const at of [-b * 0.05, b * 0.1]) add(art, lineGeometry(points([[-a - 0.04, at], [a + 0.04, at]]), 0.09), INK, 0.022);
  },
};

/** The leaves and the ears on the door of the exit: a wreath like those that hang there in the fall. */
function wreath(r = 0.3) {
  const group = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2;
    const leaf = leafArt(0.2, LEAVES[i % 4]);
    leaf.position.set(Math.cos(t) * r, Math.sin(t) * r, i * 0.012);
    leaf.rotation.z = t - Math.PI / 2 + 0.5;
    group.add(leaf);
  }
  return group;
}

const DOODLES = [
  { // the turkey that every kid draws around their hand
    move: 'hop', color: 0xc58a5a,
    lines: [[[-0.2, -0.45], [-0.45, -0.1], [-0.72, 0.1], [-0.68, 0.24], [-0.36, 0.14], [-0.5, 0.55], [-0.36, 0.62], [-0.16, 0.24], [-0.14, 0.72], [0.02, 0.72], [0.04, 0.24], [0.26, 0.6], [0.38, 0.5], [0.24, 0.1], [0.36, -0.05], [0.56, 0.2], [0.68, 0.14], [0.5, -0.25], [0.2, -0.45], [-0.2, -0.45]], [[-0.08, -0.45], [-0.08, -0.68], [0.04, -0.68]], [[0.12, -0.45], [0.12, -0.68], [0.24, -0.68]], [[0.68, 0.14], [0.8, 0.08], [0.66, 0.04]]],
    eyes: [[0.58, 0.12]],
  },
  { // a pumpkin
    move: 'sway', color: 0xe8a060,
    lines: [arc(0, -0.05, 0.6, 0.46, 0, Math.PI * 2, 26), arc(0, -0.05, 0.28, 0.46, 0, Math.PI * 2, 22), [[0, 0.41], [0.02, 0.62], [0.14, 0.7]]],
  },
  { move: 'spin', color: 0xdd8f6a, lines: [[...LEAF, LEAF[0]].map(([x, y]) => [x * 0.9, y * 0.9]), [[0, -0.75], [0, 0.35]]] },
  { // a slice of pie
    move: 'hop', color: 0xc58a5a,
    lines: [[[-0.65, -0.2], [0.6, -0.38], [0.6, 0.02], [-0.65, 0.12], [-0.65, -0.2]], [[-0.65, 0.12], [0.2, 0.42], [0.6, 0.02]], [[0.2, 0.42], [0.38, 0.4], [0.68, 0], [0.6, -0.38]]],
    eyes: [[-0.2, -0.05], [0.12, -0.09]],
  },
  { move: 'fly', color: 0xd9b050, lines: [ring(0, 0, 0.2, 1, 12), arc(0, 0.1, 0.24, 0.62, 0, Math.PI * 2, 24), [[-0.24, 0.05], [-0.42, -0.3], [0, -0.6], [0.42, -0.3], [0.24, 0.05]], [[0, -0.6], [0, -0.8]]] },
];

/** A fall afternoon: leaves in the air and on the ground, or with `indoors: true` a room with pennants. Gravy flows in the place of water. */
export const thanksgiving = {
  sky: { amount: 0.3, low: 0xffe2b0, high: 0xfff3dc },
  water: 0x9a6234,
  doodles: DOODLES,
  tuft(k, color) {
    if (k % 3) {
      const blades = new THREE.Group();
      for (const [x, h] of [[-0.1, 0.2], [0, 0.3], [0.1, 0.18]]) add(blades, lineGeometry(points([[x * 0.5, 0], [x * 1.6, h]]), 0.045, { sides: 6 }), color, 0);
      return blades;
    }
    const heap = new THREE.Group();
    for (let i = 0; i < 2 + (k % 2); i++) {
      const leaf = leafArt(0.17 + 0.03 * (i % 2), LEAVES[(k + i) % 4]);
      leaf.position.set(-0.2 + i * 0.22, 0.1 + 0.05 * (i % 2), i * 0.012);
      leaf.rotation.z = k + i * 1.9;
      heap.add(leaf);
    }
    return heap;
  },
  door({ width, height, locked }) {
    const leaf = locked ? null : wreath();
    leaf?.position.set(width / 2, height * 0.7, 0.05);
    return { leaf };
  },
  scene({ indoors = false }, { bounds, spawn = { x: 0, y: 0 } }) {
    return indoors ? { group: pennants({ left: bounds.left + 1, right: bounds.right - 1, top: bounds.top }) } : drift(spawn);
  },
  costumes: COSTUMES,
};
