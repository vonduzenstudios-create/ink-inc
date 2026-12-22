import * as THREE from 'three';
import { blobGeometry } from '../art/blob.js';
import { lineMaterial } from '../art/lines.js';
import { BLOT } from './inks.js';

const HALO = 0xb4b7c6;
const CORE = 0x8c93a6;
const DRY_SECONDS = 2.6;

/** A blot of ink that has soaked into the page, with a paler ring where the paper is still damp. */
export class BlotArt {
  group = new THREE.Group();
  #age = 0;

  constructor({ x, y }) {
    this.group.position.set(x, y, 1.8);
    this.ink = this.#add(0x141416, 1, 0.1, 0.01);
    this.#add(HALO, 1.45, 0.16, 0);
    this.#add(CORE, 0.34, 0.12, 0.02);
    this.show(1);
  }

  #add(color, r, ragged, z) {
    const mesh = new THREE.Mesh(blobGeometry([{ x: 0, y: 0, r }], ragged), lineMaterial(color, { vivid: true }));
    mesh.position.z = z;
    this.group.add(mesh);
    return mesh;
  }

  /** How far it has soaked in, from 0 to 1. */
  show(progress) {
    this.group.scale.setScalar(BLOT.r * Math.max(0.05, Math.sqrt(progress)));
  }

  dry(dt) {
    this.#age = Math.min(DRY_SECONDS, this.#age + dt);
    this.ink.material.uniforms.wet.value = 1 - this.#age / DRY_SECONDS;
  }

  dispose() {
    this.group.removeFromParent();
    for (const { geometry, material } of this.group.children) {
      geometry.dispose();
      material.dispose();
    }
  }
}
