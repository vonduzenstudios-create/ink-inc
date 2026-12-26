import * as THREE from 'three';
import { shapedSplat, SMALLEST } from '../looks/splatShapes.js';
import { splatMesh, thrown } from './splatArt.js';

const MAX = 80; // the oldest splats go at once after this many
const SPREAD = 0.14; // seconds to reach full size
const DRY = 1.6;
const STAYS = 2; // seconds before it starts to fade
const FADES = 6; // seconds that it takes to fade, more or less
const DEPTH = 0.005; // on the page: over the colour of the ground, under its lines

/** Ink that soaks into the page where it landed, dries, and fades away. */
export class Splats {
  #splats = [];
  #count = 0;
  root = new THREE.Group();

  /** `shape` is the id of a splat that the player wears, if any. */
  add(x, y, size, color, shape) {
    const shaped = size >= SMALLEST ? shapedSplat(shape) : null;
    const blobs = shaped ? thrown(shaped) : thrown(splatter(), { slant: 0.35, bend: 0.05 });
    const across = size * (0.85 + Math.random() * 0.3);
    const mesh = splatMesh(blobs, color, across);
    mesh.position.set(x, y, DEPTH + (this.#count++ % MAX) * 1e-5);
    mesh.rotation.z = shaped ? Math.random() - 0.5 : Math.random() * Math.PI * 2;
    mesh.scale.setScalar(across * 0.25);
    this.root.add(mesh);
    this.#splats.push({ mesh, size: across, age: 0, fades: FADES * (0.8 + Math.random() * 0.4) });
    if (this.#splats.length > MAX) remove(this.#splats.shift());
  }

  /** Give it real time while the clock is slowed, so ink also gets out of the way of somebody who is drawing. */
  update(dt) {
    this.#splats = this.#splats.filter((splat) => {
      const { mesh, size, fades } = splat;
      splat.age += dt;
      const faded = (splat.age - STAYS) / fades;
      if (faded >= 1) {
        remove(splat);
        return false;
      }
      const t = Math.min(1, splat.age / SPREAD);
      mesh.scale.setScalar(size * (1 - 0.75 * (1 - t) ** 3));
      mesh.material.uniforms.wet.value = Math.max(0, 1 - splat.age / DRY);
      mesh.material.uniforms.faded.value = Math.max(0, faded);
      return true;
    });
  }

  clear() {
    this.#splats.forEach(remove);
    this.#splats = [];
  }
}

function remove({ mesh }) {
  mesh.removeFromParent();
  mesh.material.dispose(); // the geometry is shared by all of them
}

/** A lopsided blot with fingers and drops, most of them thrown out to one side. About one unit across. */
function splatter() {
  const blobs = [{ x: 0, y: 0, r: 0.13 + 0.06 * Math.random() }];
  for (let i = 0; i < 3; i++) {
    const t = Math.random() * Math.PI * 2;
    blobs.push({ x: Math.cos(t) * 0.12, y: Math.sin(t) * 0.12, r: 0.06 + 0.09 * Math.random() });
  }
  const rays = 5 + Math.floor(Math.random() * 7);
  for (let i = 0; i < rays; i++) {
    const t = Math.random() * Math.PI * 2;
    const toward = 0.5 + 0.5 * Math.cos(t); // the way it was going
    const reach = 0.2 + (0.15 + 0.5 * toward) * Math.random();
    const thick = 0.02 + 0.035 * Math.random();
    // Fingers get thinner on the way out, and some of them end in a drop.
    for (let d = 0.12; d < reach * 0.75; d += 0.025) {
      blobs.push({ x: Math.cos(t) * d, y: Math.sin(t) * d, r: thick * (1.3 - d) });
    }
    if (Math.random() < 0.7) blobs.push({ x: Math.cos(t) * reach, y: Math.sin(t) * reach, r: thick * (0.7 + 0.7 * Math.random()) });
    if (Math.random() < 0.4 + 0.4 * toward) {
      const far = reach + 0.08 + 0.12 * Math.random();
      blobs.push({ x: Math.cos(t + 0.08) * far, y: Math.sin(t + 0.08) * far, r: 0.01 + 0.014 * Math.random() });
    }
  }
  return blobs;
}
