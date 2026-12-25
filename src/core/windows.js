import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../art/lines.js';
import { INK } from '../art/palette.js';

const LIGHT = 0xffd873;
const DARK = 0x5b6f9b;

/**
 * A window that is only drawn on a house: { x, y, w, h, dark }, with (x, y) its middle. Light falls through it
 * unless it is `dark`, and somebody is at home. Keep it off ground that can be erased.
 */
export function windowArt({ x, y, w = 1.1, h = 1.4, dark = false }) {
  const group = new THREE.Group();
  const add = (geometry, color, z) => {
    const mesh = new THREE.Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    group.add(mesh);
  };
  const [a, b] = [w / 2, h / 2];
  const frame = [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
  add(fillGeometry(frame), dark ? DARK : LIGHT, 0);
  add(lineGeometry([{ x: 0, y: -b }, { x: 0, y: b }], 0.06), INK, 0.01);
  add(lineGeometry([{ x: -a, y: b * 0.1 }, { x: a, y: b * 0.1 }], 0.06), INK, 0.01);
  add(lineGeometry(frame, 0.11, { closed: true }), INK, 0.02);
  add(lineGeometry([{ x: -a - 0.12, y: -b - 0.07 }, { x: a + 0.12, y: -b - 0.07 }], 0.15), INK, 0.02);
  group.position.set(x, y, 0.4);
  return group;
}
