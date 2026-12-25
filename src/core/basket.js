import * as THREE from 'three';
import { inset, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK, PAPER, WOOD } from '../art/palette.js';
import { DYE_COLORS, eggSign } from './easter/eggArt.js';
import { tagArt } from './gift.js';

const WALL = 0.2;
const LEAN = 0.18; // how much further out the rim is than the floor, on each side

/**
 * A basket that never moves. (x, y) is the middle of its floor, and w by h the room inside. With `sack: true` it is
 * a red sack with a white rim. With `hang: true` it is only a dotted frame in the air, in
 * which ornaments have to hang. With `chest: true` it is an open treasure chest.
 */
export class Basket {
  group = new THREE.Group();

  /** @param tag its number, if there are presents that only belong in this one */
  constructor(spec, { RAPIER, world }, tag = null) {
    if (spec.hang) {
      this.#frame(spec);
      return;
    }
    const { x, y, w, h, sack = false, chest = false } = spec;
    const color = sack ? APPLE : WOOD;
    const [a, b] = [w / 2, w / 2 + LEAN];
    const side = (k) => {
      const points = [{ x: x + k * a, y }, { x: x + k * (a + WALL), y }, { x: x + k * (b + WALL), y: y + h }, { x: x + k * b, y: y + h }];
      return k > 0 ? points : points.reverse();
    };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    for (const wall of [side(-1), side(1)]) {
      const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(wall.flatMap((p) => [p.x, p.y])));
      world.createCollider(hull.setFriction(0.7), body);
      const art = outlinedShape(inset(wall, 0.05), color, { line: 0.1, inner: 0.03, gap: 0.08 });
      art.position.z = 2;
      this.group.add(art);
    }
    // The wickerwork behind whatever is in it.
    const weave = (points, width) => {
      const mesh = new THREE.Mesh(lineGeometry(points, width), lineMaterial(color));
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
    if (sack) {
      for (const k of [-1, 1]) {
        const at = { x: x + k * (b + WALL / 2), y: y + h };
        for (const [width, tint, z] of [[0.46, INK, 2.1], [0.32, PAPER, 2.2]]) {
          const rim = new THREE.Mesh(lineGeometry([at, { x: at.x + k * 0.02, y: at.y + 0.04 }], width), lineMaterial(tint));
          rim.position.z = z;
          this.group.add(rim);
        }
      }
    }
    if (chest) this.#lid(x, y + h, b + WALL, h);
    if (spec.dye) {
      // The color of the eggs that it takes.
      const art = eggSign(0.3, DYE_COLORS[spec.dye]);
      art.position.set(x - b - WALL / 2, y + h * 0.5, 2.4);
      this.group.add(art);
    }
    if (tag !== null) {
      const art = tagArt(tag, 0.34);
      art.position.set(x - b - WALL / 2, y + h * 0.45, 2.4);
      this.group.add(art);
    }
  }

  /** The lid of a chest, open behind it, and golden bands on its sides. */
  #lid(x, top, half, h) {
    const lid = outlinedShape([{ x: x - half, y: top - 0.1 }, { x: x + half, y: top - 0.1 }, { x: x + half, y: top + 0.5 }, { x: x + half - 0.3, y: top + 0.85 }, { x: x - half + 0.3, y: top + 0.85 }, { x: x - half, y: top + 0.5 }], WOOD, { line: 0.12, inner: 0.04, gap: 0.12 });
    lid.position.z = -1.2;
    this.group.add(lid);
    const band = (points, width, z) => {
      for (const [more, tint, up] of [[0.08, INK, 0], [0, DOOR, 0.01]]) {
        const mesh = new THREE.Mesh(lineGeometry(points, width + more), lineMaterial(tint));
        mesh.position.z = z + up;
        this.group.add(mesh);
      }
    };
    for (const k of [-0.5, 0.5]) band([{ x: x + k * half, y: top }, { x: x + k * half, y: top + 0.76 }], 0.13, -1.1);
    for (const k of [-1, 1]) band([{ x: x + k * (half - 0.1), y: top }, { x: x + k * (half - 0.1), y: top - Math.min(0.3, h * 0.3) }], 0.14, 2.1);
  }

  /** Dashes around the room for ornaments. */
  #frame({ x, y, w, h }) {
    const dash = (from, to) => {
      const count = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 0.6));
      for (let i = 0; i < count; i++) {
        const points = [0.2, 0.8].map((k) => (i + k) / count).map((t) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }));
        for (const [width, color, z] of [[0.2, INK, -1.02], [0.1, DOOR, -1]]) {
          const mesh = new THREE.Mesh(lineGeometry(points, width), lineMaterial(color));
          mesh.position.z = z;
          this.group.add(mesh);
        }
      }
    };
    const corners = [{ x: x - w / 2, y }, { x: x + w / 2, y }, { x: x + w / 2, y: y + h }, { x: x - w / 2, y: y + h }];
    corners.forEach((corner, i) => dash(corner, corners[(i + 1) % 4]));
  }
}
