import * as THREE from 'three';
import { blobGeometry } from '../art/blob.js';
import { lineMaterial } from '../art/lines.js';
import { shapedSplat, SMALLEST } from '../looks/splatShapes.js';

const MAX = 80; // the oldest splats fade from the page after this many
const SPREAD = 0.14; // seconds to reach full size
const DRY = 3;
const DEPTH = 0.005; // on the page: over the colour of the ground, under its lines

/** Ink that stays where it landed until the level restarts. */
export class Splats {
  #splats = [];
  root = new THREE.Group();

  /** `shape` is the id of a splat that the player wears, if any. */
  add(x, y, size, color, shape) {
    const material = lineMaterial(color, { shimmer: 0.006 });
    const shaped = size >= SMALLEST ? shapedSplat(shape) : null;
    const mesh = new THREE.Mesh(shaped ? blobGeometry(shaped, 0.04) : splatter(), material);
    mesh.position.set(x, y, DEPTH + this.#splats.length * 1e-5);
    mesh.rotation.z = shaped ? Math.random() - 0.5 : Math.random() * Math.PI * 2;
    this.root.add(mesh);
    this.#splats.push({ mesh, size, age: 0 });
    if (this.#splats.length > MAX) remove(this.#splats.shift());
  }

  update(dt) {
    for (const splat of this.#splats) {
      if (splat.age > DRY) continue;
      splat.age += dt;
      const t = Math.min(1, splat.age / SPREAD);
      splat.mesh.scale.setScalar(splat.size * (1 - 0.75 * (1 - t) ** 3));
      splat.mesh.material.uniforms.wet.value = Math.max(0, 1 - splat.age / DRY);
    }
  }

  clear() {
    this.#splats.forEach(remove);
    this.#splats = [];
  }
}

function remove({ mesh }) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}

/** A middle blot with fingers and drops thrown out around it. About one unit across. */
function splatter() {
  const blobs = [{ x: 0, y: 0, r: 0.2 }];
  const rays = 7 + Math.floor(Math.random() * 5);
  for (let i = 0; i < rays; i++) {
    const t = ((i + Math.random() * 0.7) / rays) * Math.PI * 2;
    const reach = 0.24 + 0.5 * Math.random() ** 1.6;
    // Drops get smaller on the way out, joined up near the middle.
    for (let d = 0.16; d < reach * 0.6; d += 0.035) {
      blobs.push({ x: Math.cos(t) * d, y: Math.sin(t) * d, r: 0.055 * (1 - d) });
    }
    blobs.push({ x: Math.cos(t) * reach, y: Math.sin(t) * reach, r: 0.025 + 0.04 * Math.random() });
    if (Math.random() < 0.5) {
      blobs.push({ x: Math.cos(t) * (reach + 0.13), y: Math.sin(t) * (reach + 0.13), r: 0.018 });
    }
  }
  return blobGeometry(blobs);
}
