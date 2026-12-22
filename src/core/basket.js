import * as THREE from 'three';
import { inset, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { WOOD } from '../art/palette.js';
import { isInBasket } from './goal.js';

const WALL = 0.2;
const LEAN = 0.18; // how much further out the rim is than the floor, on each side

/** A basket that never moves. (x, y) is the middle of its floor, and w by h the room inside. */
export class Basket {
  group = new THREE.Group();

  constructor(spec, { RAPIER, world }) {
    this.spec = spec;
    const { x, y, w, h } = spec;
    const [a, b] = [w / 2, w / 2 + LEAN];
    const side = (k) => {
      const points = [{ x: x + k * a, y }, { x: x + k * (a + WALL), y }, { x: x + k * (b + WALL), y: y + h }, { x: x + k * b, y: y + h }];
      return k > 0 ? points : points.reverse();
    };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    for (const wall of [side(-1), side(1)]) {
      const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(wall.flatMap((p) => [p.x, p.y])));
      world.createCollider(hull.setFriction(0.7), body);
      const art = outlinedShape(inset(wall, 0.05), WOOD, { line: 0.1, inner: 0.03, gap: 0.08 });
      art.position.z = 2;
      this.group.add(art);
    }
    // The wickerwork behind whatever is in it.
    const weave = (points, width) => {
      const mesh = new THREE.Mesh(lineGeometry(points, width), lineMaterial(WOOD));
      mesh.position.z = -1;
      this.group.add(mesh);
    };
    const rows = Math.max(2, Math.round(h / 0.3));
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const half = a + LEAN * t;
      const at = y + 0.05 + (h - 0.1) * t;
      weave(Array.from({ length: 13 }, (_, k) => ({ x: x - half + (half * k) / 6, y: at + 0.035 * Math.sin(k * Math.PI + i * Math.PI + Math.PI / 2) })), 0.06);
    }
    for (let k = 1; k < 6; k++) {
      const u = (k / 6) * 2 - 1;
      weave([{ x: x + u * a, y }, { x: x + u * b, y: y + h }], 0.05);
    }
  }

  holds(at) {
    return isInBasket(this.spec, at);
  }
}
