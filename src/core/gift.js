import { Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK, PAPER } from '../art/palette.js';

const DENSITY = 28; // kg per square metre, like an apple, so it floats
const FRICTION = 0.12; // wrapping paper is smooth, so that it slides down slopes of about 8 degrees and more
const LINE = 0.12;
const ROUND = 0.14; // of its corners, as a share of its size, so that it slips over the end of a drawn line

/** What tells apart the baskets that presents belong in, together with one dot more for each. */
const TAGS = [APPLE, 0x4f8fd8, 0x3f9d4a, DOOR, 0xff8fc0];

/** A paper tag with dots that says which basket something belongs in: 0 is the first of `baskets`. */
export function tagArt(to, size) {
  const at = Array.from({ length: to + 1 }, (_, i) => ({ x: (i - to / 2) * size * 0.75, y: 0 }));
  const a = ((to + 1) * 0.75 * size) / 2 + size * 0.3;
  const b = size * 0.62;
  const card = [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
  const art = new Mesh(fillGeometry(card), lineMaterial(PAPER));
  const add = (geometry, color, z) => {
    const mesh = new Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    art.add(mesh);
  };
  add(lineGeometry(card, 0.06, { closed: true }), INK, 0.002);
  for (const dot of at) add(lineGeometry([dot], size * 0.55), TAGS[to % TAGS.length], 0.003);
  return art;
}

/** The outline of a present w by h, with cut corners. */
export function giftOutline(w, h, thinner = 0) {
  const cut = Math.min(w, h, 1.2) * ROUND;
  const [a, b] = [w / 2 - thinner, h / 2 - thinner];
  return [[-a + cut, -b], [a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut]].map(([x, y]) => ({ x, y }));
}

/** A box w by h in wrapping paper, with a ribbon around it and a bow on top. */
export function giftArt({ w, h, color = APPLE, ribbon = DOOR, to }) {
  const [a, b] = [(w - LINE) / 2, (h - LINE) / 2];
  const small = Math.min(w, h) / 2;
  const art = outlinedShape(giftOutline(w, h, LINE / 2), color, { movable: true, line: LINE, inner: 0.045, gap: 0.12 });
  const add = (geometry, tint, z) => {
    const mesh = new Mesh(geometry, lineMaterial(tint));
    mesh.position.z = z;
    art.add(mesh);
  };
  const half = small * 0.15;
  for (const [x, y] of [[half, b], [a, half]]) {
    add(fillGeometry([{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }]), ribbon, 0.012);
    for (const side of [-1, 1]) add(lineGeometry(x === a ? [{ x: -x, y: side * y }, { x, y: side * y }] : [{ x: side * x, y: -y }, { x: side * x, y }], 0.045), INK, 0.014);
  }
  for (const side of [-1, 1]) {
    const loop = [[0, 0], [0.24, 0.3], [0.52, 0.36], [0.56, 0.14], [0.3, 0.02]].map(([x, y]) => ({ x: side * x * small, y: b + y * small }));
    add(fillGeometry(side > 0 ? loop : [...loop].reverse()), ribbon, 0.024);
    add(lineGeometry(loop, 0.06, { closed: true }), INK, 0.026);
  }
  if (to !== undefined) {
    const tag = tagArt(to, small * 0.5);
    tag.position.set(0, 0, 0.03);
    art.add(tag);
  }
  art.position.z = 1;
  return art;
}

/**
 * A wrapped present, which a level lists among its `apples` with `gift: true`: it has to get into a basket like
 * them. It is 2r wide and high, or `w` by `h`. With `to: 1` only the second of the level's `baskets` will do, and both get a tag.
 */
export function makeGift({ x, y, r = 0.5, w = 2 * r, h = 2 * r, density = DENSITY, color, ribbon, to }, { RAPIER, world, physics }) {
  const outline = giftOutline(w, h);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true));
  world.createCollider(
    RAPIER.ColliderDesc.convexHull(new Float32Array(outline.flatMap((p) => [p.x, p.y])))
      .setDensity(density)
      .setFriction(FRICTION)
      // Smooth on everything, however rough that is.
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
    body,
  );
  const art = giftArt({ w, h, color, ribbon, to });
  physics.track(body, art);
  return { body, outline, art, to, material: 'crate', home: { x, y } };
}
