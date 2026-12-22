import { Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { INK, PAPER } from '../art/palette.js';

const LINE = 0.14;
const THICK = 0.5; // metres; anything thinner gets thinner lines, or its color wouldn't show

/** Where the dots of a domino are, by how many there are. */
const PIPS = [
  [],
  [[0, 0]],
  [[-1, 1], [1, -1]],
  [[-1, 1], [0, 0], [1, -1]],
  [[-1, 1], [1, 1], [-1, -1], [1, -1]],
  [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],
  [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]],
];

/**
 * A heavy box that can move: { x, y, w, h, density, color }, with its middle at (x, y). The density is
 * in kg per square metre. With `book: true` it looks like a closed book that lies flat,
 * with `can: true` like a tin can, which magnets stick to, and with `pips: [3, 5]` like a domino that
 * stands upright. With `burns: true` it catches fire like a crate.
 */
export function makeBlock({ x, y, w, h, density, color, book = false, can = false, pips = null, burns = false }, { RAPIER, world, physics }) {
  const corners = (a, b) => [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
  // Cans slip off each other, and dominoes tip over instead of sliding.
  const friction = can ? 0.2 : pips ? 1.4 : 0.6;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setDensity(density).setFriction(friction), body);

  const fine = Math.min(1, Math.min(w, h) / THICK);
  const [a, b] = [(w - LINE * fine) / 2, (h - LINE * fine) / 2];
  const art = outlinedShape(corners(a, b), color, { movable: true, line: LINE * fine, inner: 0.05 * fine, gap: 0.14 * fine });
  const line = (points, width, tint) => {
    const mesh = new Mesh(lineGeometry(points, width), lineMaterial(tint));
    mesh.position.z = 0.015;
    art.add(mesh);
  };
  if (book) {
    // The edges of the pages, between two covers. The spine is on the left.
    const [from, to] = [-a + 0.42, a];
    const rows = Math.max(2, Math.floor((h - 0.42) / 0.12));
    for (let i = 0; i < rows; i++) {
      const at = -b + 0.18 + ((2 * b - 0.36) * (i + 0.5)) / rows;
      line([{ x: from, y: at }, { x: to - 0.06, y: at }], (2 * b - 0.36) / rows, PAPER);
      if (i) line([{ x: from + 0.05, y: at - (b - 0.18) / rows }, { x: to - 0.1, y: at - (b - 0.18) / rows }], 0.025, color);
    }
    line([{ x: from, y: -b + 0.16 }, { x: from, y: b - 0.16 }], 0.05, color);
  }
  if (can) {
    // The rims of the lid and the bottom, and a wavy label.
    for (const side of [-1, 1]) line([{ x: -a, y: side * (b - 0.13) }, { x: a, y: side * (b - 0.13) }], 0.05, INK);
    line(Array.from({ length: 9 }, (_, i) => ({ x: -a + 0.14 + ((2 * a - 0.28) * i) / 8, y: 0.05 * Math.sin((i * Math.PI) / 2) })), 0.16, color);
  }
  if (pips) {
    line([{ x: -a, y: 0 }, { x: a, y: 0 }], 0.06 * fine, INK);
    pips.forEach((count, k) => {
      const size = Math.min(a, b / 2);
      for (const [px, py] of PIPS[count]) line([{ x: px * size * 0.52, y: (k ? -b / 2 : b / 2) + py * size * 0.52 }], size * 0.34, INK);
    });
  }
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline: corners(w / 2, h / 2), art, steel: can, burns, material: book ? 'book' : can ? 'steel' : 'crate', home: { x, y } };
}
