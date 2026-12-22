import { Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { PAPER } from '../art/palette.js';

const LINE = 0.14;

/**
 * A heavy box that can move: { x, y, w, h, density, color }, with its middle at (x, y). The density is
 * in kg per square metre. With `book: true` it looks like a closed book that lies flat.
 */
export function makeBlock({ x, y, w, h, density, color, book = false }, { RAPIER, world, physics }) {
  const corners = (a, b) => [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setDensity(density).setFriction(0.6), body);

  const [a, b] = [w / 2 - LINE / 2, h / 2 - LINE / 2];
  const art = outlinedShape(corners(a, b), color, { movable: true, line: LINE, inner: 0.05, gap: 0.14 });
  if (book) {
    // The edges of the pages, between two covers. The spine is on the left.
    const line = (points, width, tint) => {
      const mesh = new Mesh(lineGeometry(points, width), lineMaterial(tint));
      mesh.position.z = 0.015;
      art.add(mesh);
    };
    const [from, to] = [-a + 0.42, a];
    const rows = Math.max(2, Math.floor((h - 0.42) / 0.12));
    for (let i = 0; i < rows; i++) {
      const at = -b + 0.18 + ((2 * b - 0.36) * (i + 0.5)) / rows;
      line([{ x: from, y: at }, { x: to - 0.06, y: at }], (2 * b - 0.36) / rows, PAPER);
      if (i) line([{ x: from + 0.05, y: at - (b - 0.18) / rows }, { x: to - 0.1, y: at - (b - 0.18) / rows }], 0.025, color);
    }
    line([{ x: from, y: -b + 0.16 }, { x: from, y: b - 0.16 }], 0.05, color);
  }
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline: corners(w / 2, h / 2), art, material: book ? 'book' : 'crate', home: { x, y } };
}
