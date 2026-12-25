import { Mesh } from 'three';
import { fillGeometry, inset, lineGeometry, lineMaterial } from './lines.js';
import { APPLE, DOOR, GRASS, INK } from './palette.js';

/*
 * What makes a plain box or ball look like Christmas. Each of these draws on artwork that has its
 * outline already, and only changes how it looks.
 */

const ICING = 0xffffff;

const add = (art, geometry, color, z) => {
  const mesh = new Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  art.add(mesh);
};
const line = (art, points, width, color, z = 0.015) => add(art, lineGeometry(points.map(([x, y]) => ({ x, y })), width), color, z);

/** Slanted red stripes along a box of 2a by 2b, like a candy cane. */
export function stripes(art, a, b, color = APPLE) {
  const upright = b > a;
  const [half, long] = upright ? [a, b] : [b, a];
  const step = Math.max(0.5, half * 1.7);
  for (let at = -long + step * 0.4; at < long - half * 0.4; at += step) {
    const band = [[-half, at], [half, at + half], [half, at + half + step * 0.45], [-half, at + step * 0.45]].map(([u, v]) => [u, Math.min(long, Math.max(-long, v))]);
    const points = band.map(([u, v]) => (upright ? { x: u, y: v } : { x: v, y: -u }));
    add(art, fillGeometry(points), color, 0.012);
  }
}

/** Gingerbread: a wavy line of icing along the edge of a box of 2a by 2b, and buttons. */
export function icing(art, a, b) {
  const edge = inset([{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }], Math.min(a, b) * 0.36);
  const wave = edge.flatMap((p, i) => {
    const q = edge[(i + 1) % 4];
    const long = Math.hypot(q.x - p.x, q.y - p.y);
    const n = Math.max(2, Math.round(long / 0.16));
    const [ux, uy] = [(q.x - p.x) / long, (q.y - p.y) / long];
    return Array.from({ length: n }, (_, k) => ({ x: p.x + (q.x - p.x) * (k / n) - uy * 0.05 * (k % 2), y: p.y + (q.y - p.y) * (k / n) + ux * 0.05 * (k % 2) }));
  });
  add(art, lineGeometry(wave, 0.07, { closed: true }), ICING, 0.014);
  const long = Math.max(a, b);
  const buttons = long > 0.8 ? [-0.35, 0.35] : [0];
  buttons.forEach((at, i) => add(art, lineGeometry([a > b ? { x: at * a, y: 0 } : { x: 0, y: at * b }], Math.min(a, b) * 0.42), [APPLE, GRASS][i], 0.016));
}

/** A glass ornament of radius r: a band with dots, the light on it, and the metal cap that a hook goes into. */
export function glass(art, r) {
  const wave = (y0) => Array.from({ length: 13 }, (_, i) => {
    const x = -1 + i / 6;
    return [x * r * Math.sqrt(1 - y0 * y0) * 0.94, (y0 + 0.06 * (i % 2 ? 1 : -1)) * r];
  });
  for (const y0 of [-0.24, 0.24]) line(art, wave(y0), r * 0.09, ICING);
  for (const x of [-0.62, -0.2, 0.2, 0.62]) line(art, [[x * r, 0]], r * 0.17, DOOR);
  line(art, [2, 2.2, 2.4, 2.6].map((t) => [Math.cos(t) * r * 0.72, Math.sin(t) * r * 0.72]), r * 0.12, ICING);
  const cap = [[-0.2, 0.92], [0.2, 0.92], [0.17, 1.14], [-0.17, 1.14]].map(([x, y]) => ({ x: x * r, y: y * r }));
  add(art, fillGeometry(cap), DOOR, 0.026);
  add(art, lineGeometry(cap, 0.06, { closed: true }), INK, 0.028);
  line(art, Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI).map((t) => [Math.cos(t) * r * 0.11, r * (1.14 + 0.13 * Math.sin(t))]), 0.05, INK, 0.024);
}
