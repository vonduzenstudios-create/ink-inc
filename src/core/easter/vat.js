import { Group, Mesh, MeshBasicMaterial } from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../../art/lines.js';
import { DYE_COLORS } from './eggArt.js';

/** Dye for eggs in a hollow of the ground: { x, y, w, h, dye }, from its lower left corner. Everything goes through it, and only eggs take it on. */
export function vatArt({ x, y, w, h, dye }) {
  const art = new Group();
  const color = DYE_COLORS[dye];
  const count = Math.ceil(w / 0.25);
  const top = Array.from({ length: count + 1 }, (_, i) => ({ x: (w * i) / count, y: h + 0.05 * Math.sin(i * 1.3) }));
  const wash = new Mesh(fillGeometry([{ x: 0, y: 0 }, { x: w, y: 0 }, ...[...top].reverse()]), new MeshBasicMaterial({ color, transparent: true, opacity: 0.62, depthWrite: false }));
  wash.position.z = 2.2;
  const line = (points, width, z) => {
    const mesh = new Mesh(lineGeometry(points, width), lineMaterial(color, { vivid: true }));
    mesh.position.z = z;
    art.add(mesh);
  };
  art.add(wash);
  line(top, 0.13, 2.3);
  for (const [u, v, long] of [[0.2, 0.55, 0.5], [0.6, 0.35, 0.7], [0.45, 0.75, 0.35]]) line([{ x: u * w, y: v * h }, { x: u * w + long, y: v * h + 0.03 }], 0.07, 2.25);
  art.position.set(x, y, 0);
  return art;
}
