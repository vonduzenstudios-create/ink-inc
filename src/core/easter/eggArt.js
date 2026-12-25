import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../../art/lines.js';
import { APPLE, DOOR, INK, WOOD } from '../../art/palette.js';

const SIDES = 40;
export const LONG = 1.25; // how much higher than wide an egg is
const LINE = 0.12;
const SHELL = 0xb9ae97; // the inner line of a white one

export const DYE_COLORS = { red: APPLE, yellow: DOOR, blue: 0x4f8fd8, orange: 0xf0843a, green: 0x4fae4a, purple: 0x9f68d2, brown: 0x94694a, water: 0x9fd4ee };
export const EGG_COLORS = [0xff8fc0, 0x6db6ea, DOOR, 0x4fae4a, 0xb06fd8, 0xf0843a];

/** The outline of an egg that stands on its blunt end, 2r wide. */
export const eggOutline = (r) => Array.from({ length: SIDES }, (_, i) => (i / SIDES) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r * (1 - 0.15 * Math.sin(t)), y: Math.sin(t) * r * LONG }));

const add = (art, geometry, color, z) => {
  const mesh = new Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  art.add(mesh);
};

/** Half as wide as the egg is at a height, both as shares of r. */
const halfAt = (v) => {
  const s = Math.max(-1, Math.min(1, v / LONG));
  return Math.sqrt(1 - s * s) * (1 - 0.15 * s);
};

/** Bands around an egg: a zigzag between two rows of dots, or waves. */
function pattern(art, r, tint, kind) {
  const row = (v, wave, n) => Array.from({ length: n + 1 }, (_, i) => ({ x: ((i / n) * 2 - 1) * r * halfAt(v) * 0.88, y: (v + (i % 2 ? wave : -wave)) * r }));
  if (kind % 3 === 2) {
    for (const v of [-0.55, 0, 0.55]) add(art, lineGeometry(row(v, 0.07, 10), r * 0.15), tint, 0.013);
    return;
  }
  add(art, lineGeometry(row(0, 0.14, 8), r * 0.13), tint, 0.013);
  for (const v of [-0.52, 0.52]) {
    if (kind % 3 === 1) add(art, lineGeometry(row(v, 0, 6), r * 0.12), tint, 0.013);
    else for (const u of [-0.6, -0.2, 0.2, 0.6]) add(art, lineGeometry([{ x: u * r * halfAt(v), y: v * r }], r * 0.2), tint, 0.013);
  }
}

/** Draw an egg into a group in the place of whatever is there. A plain white one has no color. */
export function paintEgg(art, r, { color = null, kind = 0, line = Math.min(LINE, r * 0.3), giant = false } = {}) {
  for (const { geometry, material } of art.children) {
    geometry.dispose();
    material.dispose();
  }
  art.clear();
  const outline = eggOutline(r - line / 2);
  const shell = outlinedShape(outline, color ?? SHELL, { ...(color === null && { fill: 0xffffff }), movable: true, line, inner: Math.min(0.045, r * 0.1), gap: line });
  art.add(...shell.children);
  if (color !== null) pattern(art, r, 0xffffff, kind);
  if (giant) for (const [x, y] of [[-0.5, 0.15], [0.2, -0.6], [0.45, 0.4], [-0.15, 0.75], [-0.35, -0.35]]) add(art, lineGeometry([{ x: x * r, y: y * r }], r * 0.09), color ?? SHELL, 0.014);
  // Where the light falls on it.
  add(art, lineGeometry([2.3, 2.5, 2.7].map((t) => ({ x: Math.cos(t) * r * 0.66, y: Math.sin(t) * r * 0.66 * LONG })), r * 0.12), 0xffffff, 0.016);
  return art;
}

export const eggArt = (r, look) => paintEgg(new Group(), r, look);

/** A nest of straw around (0, 0), which is on the ground, w wide. */
export function nestArt(w) {
  const art = new Group();
  const straw = (k, from, to, dip, width, color, z) => add(art, lineGeometry([[from, 0.3 + k * 0.05], [from * 0.5, 0.12 - dip], [0, 0.04 - dip], [to * 0.5, 0.12 - dip], [to, 0.28 - k * 0.04]].map(([x, y]) => ({ x: (x * w) / 2, y })), width), color, z);
  straw(0, -1.05, 1.05, -0.05, 0.36, INK, 0);
  straw(0, -1, 1, -0.05, 0.24, WOOD, 0.01);
  for (const k of [-1, 0, 1]) straw(k, -1.1 + k * 0.05, 1.08 + k * 0.06, -0.05 + k * 0.05, 0.05, INK, 0.02);
  return art;
}

/** An egg drawn flat with fillGeometry, for signs. */
export function eggSign(r, color) {
  const art = new Group();
  add(art, fillGeometry(eggOutline(r)), color, 0);
  add(art, lineGeometry(eggOutline(r), 0.05, { closed: true }), INK, 0.01);
  return art;
}
