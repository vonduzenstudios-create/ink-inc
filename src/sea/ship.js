import { outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK, PAPER, WOOD } from '../art/palette.js';
import { brush, flat, ring, shape } from './parts.js';

const DECK = 0.36; // of its height, how high the deck is
const KEEL = 1.7; // times the usual density, so that it rights itself
const DENSITY = 24;
const DEEP = 0x2c3140;
const FOOT = { w: 1.6, h: 0.35 }; // what a mast stands on

/**
 * A wooden ship to sail in: a block with `ship: true`, { x, y, w, h, density, color, angle, flip, steady, mast, flag }. (x, y) is
 * the middle of the box around its hull, which looks to the right, or with `flip: true` to the left. It floats like
 * anything hollow, stays dry inside until water comes over its rim, and carries whoever and whatever is on deck.
 * `mast` is how high a mast is drawn on it, which is only a picture, as is the `flag` on top: a color, or 'pirate'.
 */
export function makeShip({ x, y, w, h, density = DENSITY, color = WOOD, angle = 0, flip = false, steady = 0.8, mast = 0, flag = APPLE }, { RAPIER, world, physics }) {
  const [a, b] = [w / 2, h / 2];
  const side = flip ? -1 : 1;
  const deck = -b + h * DECK;
  const bow = Math.min(1.5, w * 0.24);
  const rail = 0.24;
  const hull = [[-a + 0.55, -b], [a - bow, -b], [a - bow * 0.42, -b + h * 0.24], [a - 0.42, deck], [-a + 0.2, deck], [-a + 0.24, -b + h * 0.2]];
  const front = [[a - 0.42 - rail, deck - 0.02], [a - 0.42, deck - 0.02], [a, b], [a - rail, b]];
  const back = [[-a + 0.2, deck - 0.02], [-a + 0.2 + rail, deck - 0.02], [-a + rail, b], [-a, b]];
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(angle).setCcdEnabled(true).setAngularDamping(steady));
  for (const [points, heavy] of [[hull, KEEL], [front, 0.6], [back, 0.6]]) {
    world.createCollider(RAPIER.ColliderDesc.convexHull(flat(shape(points, side))).setDensity(density * heavy).setFriction(0.8), body);
  }
  const outline = shape([hull[0], hull[1], hull[2], hull[3], front[2], front[3], front[0], back[1], back[2], back[3], hull[4], hull[5]], side);
  const art = outlinedShape(outline, color, { movable: true, line: 0.14, inner: 0.045, gap: 0.12 });
  const { line, fill } = brush(art, side);
  // Planks along the hull, a golden rim and portholes.
  for (const t of [0.36, 0.7]) line([[-a + 0.42, -b + h * DECK * t], [a - bow * (1 - t) - 0.5, -b + h * DECK * t]], 0.045, INK);
  line([[a - 0.12, b - 0.08], [a - 0.5, deck + 0.05]], 0.08, DOOR);
  line([[-a + 0.12, b - 0.08], [-a + 0.3, deck + 0.05]], 0.08, DOOR);
  if (mast) {
    const top = deck + mast;
    for (const [width, tint, z] of [[0.2, INK, -0.3], [0.09, color, -0.29]]) line([[-0.1, deck], [-0.1, top]], width, tint, z);
    const cloth = Array.from({ length: 7 }, (_, i) => i / 6).map((t) => [-0.15 - t * 1.5, 0.09 * Math.sin(t * 6)]);
    const flagged = [...cloth.map(([px, py]) => [px, top - 0.1 + py]), ...cloth.toReversed().map(([px, py]) => [px, top - 1.05 + py])];
    const pirate = flag === 'pirate';
    fill(flagged, pirate ? DEEP : flag, -0.28);
    line(flagged, 0.08, INK, -0.27, true);
    if (pirate) skull({ line, fill }, -0.9, top - 0.56);
  }
  art.position.z = 1;
  physics.track(body, art);
  return { body, outline, art, material: 'plank', home: { x, y, angle } };
}

/**
 * The mast of a wreck or a fort, which stands loose and can be shot down: a block with `mast: true`, { x, y, w, h, density, flag }. The
 * box is only the pole, which stands on a heavy foot, and the sail with a skull on it is a picture.
 */
export function makeMast({ x, y, w = 0.4, h, density = 16, angle = 0, color = WOOD }, { RAPIER, world, physics }) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(angle).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setDensity(density).setFriction(0.8), body);
  world.createCollider(RAPIER.ColliderDesc.cuboid(FOOT.w / 2, FOOT.h / 2).setTranslation(0, FOOT.h / 2 - h / 2).setDensity(density * 6).setFriction(0.8), body);
  const around = (d) => shape([[-FOOT.w / 2 + d, -h / 2 + d], [FOOT.w / 2 - d, -h / 2 + d], [FOOT.w / 2 - d, FOOT.h - h / 2 - d], [w / 2 - d, FOOT.h - h / 2 - d], [w / 2 - d, h / 2 - d], [-w / 2 + d, h / 2 - d], [-w / 2 + d, FOOT.h - h / 2 - d], [-FOOT.w / 2 + d, FOOT.h - h / 2 - d]]);
  const outline = around(0);
  const art = outlinedShape(around(0.06), color, { movable: true, line: 0.12, inner: 0.03, gap: 0.09 });
  const tools = brush(art);
  const [wide, top, foot] = [h * 0.3, h / 2 - 0.5, -h * 0.12];
  const cloth = [[-wide, foot], [-wide * 0.5, foot + 0.18], [0, foot + 0.05], [wide * 0.5, foot + 0.18], [wide, foot], [wide * 0.86, (top + foot) / 2], [wide, top], [-wide, top], [-wide * 0.86, (top + foot) / 2]];
  tools.fill(cloth, DEEP, 0.05);
  tools.line(cloth, 0.11, INK, 0.06, true);
  tools.line([[-wide - 0.2, top], [wide + 0.2, top]], 0.2, INK, 0.07);
  tools.line([[-wide - 0.15, top], [wide + 0.15, top]], 0.09, color, 0.08);
  skull(tools, 0, (top + foot) / 2, 0.07, h * 0.24);
  art.position.z = 0.9;
  physics.track(body, art);
  return { body, outline, art, material: 'plank', home: { x, y, angle } };
}

/** A small skull over crossed bones. */
export function skull({ line, fill }, x, y, z = -0.26, size = 1) {
  for (const s of [-1, 1]) line([[x - s * 0.3 * size, y - 0.26 * size], [x + s * 0.3 * size, y + 0.02 * size]], 0.07 * size, PAPER, z);
  fill(ring(x, y + 0.04 * size, 0.2 * size, 0.19 * size), PAPER, z + 0.002);
  fill([[x - 0.1 * size, y - 0.24 * size], [x + 0.1 * size, y - 0.24 * size], [x + 0.1 * size, y - 0.05 * size], [x - 0.1 * size, y - 0.05 * size]], PAPER, z + 0.003);
  for (const s of [-1, 1]) line([[x + s * 0.075 * size, y + 0.03 * size]], 0.09 * size, DEEP, z + 0.005);
}
