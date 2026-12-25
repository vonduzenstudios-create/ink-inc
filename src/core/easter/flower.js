import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../../art/lines.js';
import { DOOR, GRASS, INK } from '../../art/palette.js';
import { DROP_AREA } from '../../weather/paint.js';

const HEAD = { w: 2.2, thick: 0.34, low: 0.3 };
const UNIT = 1.45; // square metres in a unit of painted water
const GROWS = 1.5; // metres a second
const SIP = 3; // drops in a step
const ROOTS = { x: 0.8, y: 1.1 }; // how far they reach past the head and up
const COLORS = [0xff8fc0, DOOR, 0xb06fd8, 0xf0843a];

/**
 * A flower that grows when painted water reaches its roots, and lifts what stands on it: { x, y, h, needs, w }, with its foot at
 * (x, y). After `needs` units of water it is h metres high.
 */
export class Flower {
  constructor({ x, y, h, needs, w = HEAD.w }, { RAPIER, world, physics }, i) {
    Object.assign(this, { x, y, h, needs, w, physics });
    this.home = { x, y: y + HEAD.low };
    this.drunk = 0; // units
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.home.x, this.home.y));
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, HEAD.thick / 2).setFriction(0.9), this.body);
    const [a, b] = [w / 2, HEAD.thick / 2];
    this.outline = [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }];
    this.art = headArt(w, COLORS[i % COLORS.length]);
    physics.track(this.body, this.art);
    this.scenery = new Group();
    this.stem = new Group();
    for (const [width, color, z] of [[0.3, INK, 0], [0.16, GRASS, 0.01]]) {
      const mesh = new Mesh(lineGeometry(Array.from({ length: 9 }, (_, k) => ({ x: 0, y: k / 8 })), width), lineMaterial(color));
      mesh.position.z = z;
      this.stem.add(mesh);
    }
    this.leaves = [-1, 1].map((k) => {
      const leaf = [[0, 0], [0.35, 0.05], [0.8, 0.42], [0.95, 0.85], [0.5, 0.62], [0.12, 0.25]].map(([px, py]) => ({ x: k * px, y: py }));
      const art = outlinedShape(k > 0 ? leaf : leaf.reverse(), GRASS, { line: 0.09, inner: 0.03, gap: 0.09 });
      art.position.z = 0.02;
      this.scenery.add(art);
      return art;
    });
    this.scenery.add(this.stem);
    this.scenery.position.set(x, y, -0.6);
    this.#pose();
  }

  /** Take in drops of painted water around its foot. */
  drink(paint) {
    let left = SIP;
    for (let i = paint.count - 1; i >= 0 && left && this.drunk < this.needs; i--) {
      if (Math.abs(paint.x[i] - this.x) > this.w / 2 + ROOTS.x || paint.y[i] < this.y - 0.4 || paint.y[i] > this.y + ROOTS.y) continue;
      paint.remove(i);
      this.drunk += DROP_AREA / UNIT;
      left--;
    }
  }

  move(dt) {
    const goal = this.home.y + (this.h - HEAD.low) * Math.min(1, this.drunk / this.needs);
    const { y } = this.body.translation();
    if (goal - y > 1e-4) this.body.setNextKinematicTranslation({ x: this.x, y: Math.min(goal, y + GROWS * dt) });
  }

  /** The stem follows the head, which replays move too. */
  render() {
    this.#pose();
  }

  #pose() {
    const high = this.art.position.y - this.y;
    this.stem.scale.y = Math.max(0.05, high);
    const share = Math.min(1, high / this.h);
    this.leaves.forEach((leaf, k) => {
      leaf.position.y = high * (0.12 + 0.22 * k);
      leaf.scale.setScalar(0.55 + 0.6 * share);
    });
  }

  reset() {
    this.drunk = 0;
    this.physics.place(this.body, this.home);
  }
}

/** Petals in a row, seen from the side, with a flat top to stand on. */
function headArt(w, color) {
  const art = new Group();
  const add = (geometry, tint, z) => {
    const mesh = new Mesh(geometry, lineMaterial(tint));
    mesh.position.z = z;
    art.add(mesh);
  };
  const [a, b] = [w / 2, HEAD.thick / 2];
  const cup = [[-0.28, -b - 0.28], [0.28, -b - 0.28], [a * 0.6, -b + 0.08], [-a * 0.6, -b + 0.08]].map(([x, y]) => ({ x, y }));
  add(fillGeometry(cup), GRASS, -0.02);
  add(lineGeometry(cup, 0.1, { closed: true }), INK, -0.01);
  const petals = 5;
  const edge = [];
  for (let i = 0; i < petals; i++) {
    const [from, to] = [a - (2 * a * i) / petals, a - (2 * a * (i + 1)) / petals];
    for (let k = 0; k < 6; k++) edge.push({ x: from + ((to - from) * k) / 6, y: -b * 0.4 - Math.sin((k / 6) * Math.PI) * 0.24 });
  }
  art.add(...outlinedShape([...edge.reverse(), { x: a, y: -b * 0.4 }, { x: a - 0.03, y: b - 0.05 }, { x: -a + 0.03, y: b - 0.05 }], color, { movable: true, line: 0.11, inner: 0.04, gap: 0.09 }).children);
  for (const u of [-0.4, 0, 0.4]) add(lineGeometry([{ x: u * a, y: b - 0.13 }], 0.13), 0xffffff, 0.03);
  art.position.z = 0.9;
  return art;
}
