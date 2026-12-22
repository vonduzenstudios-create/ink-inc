import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { INK, THORN } from '../art/palette.js';

const SPACING = 0.42;
const PIERCED = 0.15; // metres; a drawn loop with a thinner rim doesn't keep thorns out

/**
 * A bed of thorns along a path of ground points, running left to right. Thorns hurt feet
 * but are not solid, so drawings rest on the ground below and can stick up above the tips.
 */
export class Thorns {
  group = new THREE.Group();

  constructor({ points, height = 0.6 }) {
    this.points = points;
    this.height = height;
    const ink = lineMaterial(INK);
    const accent = lineMaterial(THORN);
    const left = points[0].x;
    const count = Math.round((points.at(-1).x - left) / SPACING);
    for (let i = 0; i < count; i++) {
      const x = left + (i + 0.5) * SPACING;
      const wobble = Math.sin(i * 12.9);
      const base = this.#groundAt(x);
      const tip = { x: x + wobble * 0.12, y: base + height * (0.92 + 0.08 * wobble) };
      const half = SPACING * 0.5;
      this.#add([{ x: x - half, y: base }, tip, { x: x + half, y: base }], 0.09, ink, 0.5);
      this.#add([{ x, y: base + 0.05 }, { x: x + wobble * 0.06, y: base + height * 0.55 }], 0.05, accent, 0.49);
    }
  }

  #add(points, width, material, z) {
    const mesh = new THREE.Mesh(lineGeometry(points, width), material);
    mesh.position.z = z;
    this.group.add(mesh);
  }

  /** Height of the ground under the thorns at x, or null outside the bed. */
  #groundAt(x) {
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1];
      const b = this.points[i];
      if (x >= a.x && x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
    }
    return null;
  }

  /**
   * True if feet at this point are among the thorns. The very tips are forgiving, and inside
   * a drawn loop the feet are safe if its rim is thick enough.
   */
  hurts({ x, y }, rim = 0) {
    if (rim > PIERCED) return false;
    const ground = this.#groundAt(x);
    return ground !== null && y < ground + this.height * 0.8 && y > ground - 1;
  }
}
