import { Mesh } from 'three';
import { icing, stripes } from '../art/festive.js';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { DOOR, INK, PAPER } from '../art/palette.js';
import { giftArt } from './gift.js';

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
 * with `can: true` like a tin can, and with `pips: [3, 5]` like a domino that
 * stands upright. With `burns: true` it catches fire like a crate. `angle` turns it, in radians.
 * With `ice: true` it slides away under anything.
 * With `bang: 1` it is a firecracker, which goes off a moment after it catches fire. The number is how big the
 * bang is. With `rocket: true` as well it first flies off, the way that its top points.
 * With `candy: true` it is a stick of candy cane, and with `ginger: true` gingerbread. With `gift: true`
 * it is wrapped, with a `ribbon` of another color (gift.js). A `sleigh: true` is made in sleigh.js, and a `ship: true` or `mast: true` in src/sea/ship.js.
 * Cans slip off each other, and dominoes tip over instead of sliding. `friction` says otherwise.
 */
export function makeBlock({ x, y, w, h, density, color, book = false, can = false, pips = null, burns = false, angle = 0, ice = false, bang = 0, rocket = false, candy = false, ginger = false, gift = false, ribbon, friction = ice ? 0.02 : can ? 0.2 : pips ? 1.4 : 0.6 }, { RAPIER, world, physics }) {
  const corners = (a, b) => [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(angle).setAngularDamping(rocket ? 5 : 0).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setDensity(density).setFriction(friction).setFrictionCombineRule(ice ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average), body);

  const fine = Math.min(1, Math.min(w, h) / THICK);
  const [a, b] = [(w - LINE * fine) / 2, (h - LINE * fine) / 2];
  const art = gift ? giftArt({ w, h, color, ribbon }) : outlinedShape(rocket ? [...corners(a, b).slice(0, 2), { x: a, y: b - a * 1.5 }, { x: 0, y: b }, { x: -a, y: b - a * 1.5 }] : corners(a, b), color, { movable: true, line: LINE * fine, inner: 0.05 * fine, gap: 0.14 * fine });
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
  if (candy) stripes(art, a - LINE * fine * 0.4, b - LINE * fine * 0.4);
  if (ginger) icing(art, a, b);
  if (ice) for (const [x0, y0, long] of [[-0.55, 0.15, 0.5], [-0.3, 0.05, 0.3], [0.15, -0.6, 0.35]]) line([{ x: x0 * a, y: y0 * b }, { x: (x0 + long) * a, y: y0 * b + long * a }], 0.06, 0xffffff);
  if (bang) {
    // Paper bands around it, and the fuse: on top, or below a rocket together with its fins.
    const bands = rocket ? [-b + 0.16 * b, 0.1 * b] : [-b * 0.62, b * 0.62];
    for (const at of bands) line([{ x: -a + 0.05, y: at }, { x: a - 0.05, y: at }], Math.min(0.14, b * 0.2), DOOR);
    const end = rocket ? -b : b;
    const way = Math.sign(end);
    line([{ x: 0, y: end }, { x: 0.05, y: end + way * 0.12 }, { x: -0.03, y: end + way * 0.24 }], 0.06, INK);
    if (rocket) for (const side of [-1, 1]) line([{ x: side * a, y: -b + b * 0.45 }, { x: side * (a + 0.16), y: -b - 0.04 }, { x: side * a, y: -b + 0.06 }], 0.07, INK);
  }
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline: corners(w / 2, h / 2), art, burns: burns || bang > 0, bang, rocket, material: book ? 'book' : ice ? 'stone' : can ? 'steel' : 'crate', home: { x, y, angle } };
}
