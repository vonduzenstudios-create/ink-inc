import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../art/lines.js';
import { COFFEE } from '../art/palette.js';

/**
 * Spilled coffee soaked into the page. Ink can't be drawn on it, and drawings that touch it
 * dissolve. The player can walk and jump through. (x, y) is the lower left corner.
 */
export class Stain {
  group = new THREE.Group();

  constructor({ x, y, w, h }, { RAPIER, world }) {
    const outline = blot(w, h, 0);
    // A sensor stops nothing that moves, but the pen treats it as solid.
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y])))
        .setTranslation(x + w / 2, y + h / 2)
        .setSensor(true),
      // The pen tells solid things apart by their body, so a stain needs one too.
      world.createRigidBody(RAPIER.RigidBodyDesc.fixed()),
    );
    this.group.position.set(x + w / 2, y + h / 2, -8);

    // Coffee dries darkest at its rim, with a fainter ring where it first settled.
    this.#wash(outline, 0.34);
    this.#wash(blot(w - 0.5, h - 0.5, 1.2), 0.2);
    this.#rim(outline, 0.12, 0.02);
    this.#rim(blot(w - 0.45, h - 0.6, 0.6), 0.045, 0.01);
    for (const [dx, dy, r] of [[0.6, 0.36, 0.17], [0.585, -0.1, 0.09], [-0.56, 0.42, 0.12], [-0.3, 0.55, 0.2]]) {
      const drop = Array.from({ length: 20 }, (_, i) => {
        const t = (i / 20) * Math.PI * 2;
        return { x: dx * w + Math.cos(t) * r, y: dy * h + Math.sin(t) * r };
      });
      this.#wash(drop, 0.34);
      this.#rim(drop, 0.06, 0.02);
    }
  }

  /** Thin enough to see the ruled lines through. */
  #wash(outline, opacity) {
    const material = new THREE.MeshBasicMaterial({ color: COFFEE, transparent: true, opacity, depthWrite: false });
    this.group.add(new THREE.Mesh(fillGeometry(outline), material));
  }

  /** Stays brown while the page drains to gray, because that is when it matters. */
  #rim(outline, width, z) {
    const mesh = new THREE.Mesh(lineGeometry(outline, width, { closed: true }), lineMaterial(COFFEE, { vivid: true }));
    mesh.position.z = z;
    this.group.add(mesh);
  }
}

/** A rounded blob about this wide and high, centred on 0, 0. */
function blot(w, h, phase) {
  return Array.from({ length: 120 }, (_, i) => {
    const t = (i / 120) * Math.PI * 2;
    // Between an ellipse and a rectangle.
    const c = Math.cos(t);
    const s = Math.sin(t);
    const r = (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.25;
    const wave = 1 + 0.022 * Math.sin(t * 5 + phase) + 0.014 * Math.sin(t * 11 + 2 + phase * 2);
    return { x: (w / 2) * c * r * wave, y: (h / 2) * s * r * wave };
  });
}
