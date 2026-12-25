import { Group, Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../../art/lines.js';

export const CHOCOLATE = 0x8a5a3c;
const MILK = 0xc08a66; // the lighter brown inside its lines
const DENSITY = 60;
const MELTS = 3.2; // seconds in the heat until a piece is gone, however big it is
const STEP = 0.06; // metres that melt at a time
const LEAST = 0.22; // metres; a puddle that is flatter than that is gone

/** Points of a bunny that sits and looks to the right, in a box from -1 to 1. */
const BUNNY = [[-0.7, -1], [0.8, -1], [0.95, -0.86], [0.6, -0.72], [0.66, -0.2], [0.55, 0.05], [0.95, 0.2], [0.98, 0.38], [0.6, 0.55], [0.42, 0.55], [0.52, 0.98], [0.3, 1], [0.12, 0.6], [0.02, 0.97], [-0.2, 0.95], [-0.12, 0.45], [-0.3, 0.1], [-0.78, -0.15], [-0.98, -0.55], [-0.92, -0.85]];

/** A block of chocolate that melts in a fire: { x, y, w, h, choco, bunny, density }. With `bunny: true` it is a hollow bunny. */
export function makeChocolate({ x, y, w, h, bunny = false, density = DENSITY }, { RAPIER, world, physics }) {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true));
  let collider = null;
  // A new one each time, because contacts don't follow when the shape of one changes.
  const harden = (high) => {
    if (collider) world.removeCollider(collider, true);
    collider = world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, high / 2).setDensity(density).setFriction(0.5), body);
  };
  harden(h);
  const art = new Group();
  const inner = new Group();
  art.add(inner);
  const [a, b] = [w / 2 - 0.07, h / 2 - 0.07];
  const outline = bunny ? BUNNY.map(([px, py]) => ({ x: px * a, y: py * b })) : corners(a, b);
  inner.add(...outlinedShape(outline, CHOCOLATE, { fill: MILK, movable: true, line: 0.14, inner: 0.05, gap: 0.13 }).children);
  const line = (points, width, color) => {
    const mesh = new Mesh(lineGeometry(points, width), lineMaterial(color));
    mesh.position.z = 0.015;
    inner.add(mesh);
  };
  if (bunny) {
    line([{ x: 0.52 * a, y: 0.36 * b }], 0.16, 0xffffff);
    line([{ x: -0.25 * a, y: -0.75 * b }, { x: 0.1 * a, y: -0.35 * b }, { x: 0.02 * a, y: -0.1 * b }], 0.07, CHOCOLATE);
    for (const v of [-0.02, -0.08]) line([{ x: -0.2 * a, y: v * b }, { x: 0.55 * a, y: (v - 0.03) * b }], 0.12, 0xff8fc0);
  } else {
    // The squares of a bar.
    const [cols, rows] = [Math.max(1, Math.round(w / 0.8)), Math.max(1, Math.round(h / 0.8))];
    for (let i = 1; i < cols; i++) line([{ x: -a + (2 * a * i) / cols, y: -b }, { x: -a + (2 * a * i) / cols, y: b }], 0.07, CHOCOLATE);
    for (let i = 1; i < rows; i++) line([{ x: -a, y: -b + (2 * b * i) / rows }, { x: a, y: -b + (2 * b * i) / rows }], 0.07, CHOCOLATE);
  }
  art.position.z = 1;
  physics.track(body, art);
  let high = h;
  let soft = 0; // metres that melted since its shape was last worked out
  const thing = {
    body, art, outline: corners(w / 2, h / 2), material: 'crate', home: { x, y }, sized: true, choco: true,
    /** Half its height, which replays keep. */
    get r() { return high / 2; },
    show(r) {
      high = r * 2;
      inner.scale.set(1 + 0.25 * (1 - high / h), high / h, 1);
      thing.outline = corners(w / 2, r);
    },
    /** It is hot for a moment. True once nothing is left. */
    melt(dt) {
      soft += (h / MELTS) * dt;
      if (soft < STEP) return false;
      const next = high - soft;
      soft = 0;
      if (next < LEAST) return true;
      const at = body.translation();
      const angle = body.rotation();
      const down = (high - next) / 2;
      body.setTranslation({ x: at.x + Math.sin(angle) * down, y: at.y - Math.cos(angle) * down }, true);
      thing.show(next / 2);
      harden(next);
      return false;
    },
    reset() {
      thing.show(h / 2);
      soft = 0;
      harden(h);
    },
  };
  return thing;
}

const corners = (a, b) => [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
