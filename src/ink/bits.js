import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { page } from '../art/page.js';

const LIFE = 0.7; // seconds
const GRAVITY = 20;

/** Short strokes that fly off and shrink away: splinters and eraser crumbs. */
export class Bits {
  #bits = [];
  #geometry = lineGeometry([{ x: -0.07, y: 0 }, { x: 0.07, y: 0 }], 0.05);

  constructor(scene) {
    this.scene = scene;
  }

  spray(at, color, count, speed) {
    const material = lineMaterial(color);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.#geometry, material);
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + 0.6 * Math.random());
      mesh.position.set(at.x, at.y, 3);
      mesh.rotation.z = angle;
      this.scene.add(mesh);
      this.#bits.push({
        mesh,
        age: LIFE * 0.4 * Math.random(),
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v + speed * 0.5,
        spin: (Math.random() - 0.5) * 24,
      });
    }
  }

  update(dt) {
    this.#bits = this.#bits.filter((bit) => {
      bit.age += dt;
      if (bit.age >= LIFE) {
        bit.mesh.removeFromParent();
        return false;
      }
      bit.vx += page.down.value.x * GRAVITY * dt;
      bit.vy += page.down.value.y * GRAVITY * dt;
      bit.mesh.position.x += bit.vx * dt;
      bit.mesh.position.y += bit.vy * dt;
      bit.mesh.rotation.z += bit.spin * dt;
      bit.mesh.scale.setScalar(1 - (bit.age / LIFE) ** 2);
      return true;
    });
  }

  clear() {
    for (const { mesh } of this.#bits) mesh.removeFromParent();
    this.#bits = [];
  }
}
