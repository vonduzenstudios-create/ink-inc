import * as THREE from 'three';
import { fillGeometry, inset, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, GRASS, INK, PAPER, STEEL, WOOD } from '../art/palette.js';

const BLUE = 0x4f8fd8;
const WHEEL = { r: 0.42, density: 30, grip: 2 };
const ENGINE = { w: 3.1, density: 22 };
const WAGON = { w: 3.2, h: 1.1, floor: 0.26, wall: 0.22, density: 16, colors: [GRASS, BLUE, DOOR] };
const LINK = 0.5; // metres between two cars
const BASE = WHEEL.r + 0.08; // the floor of a car over the rails
const MOTOR = 160; // how hard it turns the wheels, in newton metres for each radian per second that they are too slow
const BRAKE = 4000; // the same while it stands, so that nobody pushes it away
const LINE = 0.13;

/** The side of the engine, that heads right, from its lower left corner over the middle between its wheels. */
const SIDE = [[-1.55, 0], [1.55, 0], [1.75, 0.2], [1.55, 0.45], [1.5, 1.2], [1.15, 1.25], [1.2, 1.75], [0.65, 1.75], [0.7, 1.25], [-0.35, 1.25], [-0.35, 1.95], [-0.15, 1.95], [-0.15, 2.2], [-1.75, 2.2], [-1.75, 1.95], [-1.55, 1.95]];

/**
 * A toy train that starts when it is wound up: { x, y, wagons, speed, lock, to }. (x, y) is the rail under the middle of the engine, and
 * `wagons` how many open ones it pulls, 1 if left out. It runs right with `speed`, or left if that is negative, from when a key
 * of its color comes near, or while the scales of its color are down, until the engine is at x = `to`. Anyone and anything can ride along.
 * With `free: true` it has no motor and no brakes, only wheels.
 */
export class Train {
  /** How fast it is seen to go, for its sound. */
  pace = 0;

  constructor({ x, y, wagons = 1, speed = 4, lock = null, to = null, free = false, engine = true }, { RAPIER, world, physics }) {
    Object.assign(this, { x, y, h: 2.5, speed, lock, to, free, physics });
    const way = Math.sign(speed) || 1;
    this.way = way;
    this.used = false;
    this.cars = [];
    this.wheels = [];
    const kit = { RAPIER, world, physics };
    let at = x;
    let before = null;
    for (let i = engine ? 0 : 1; i <= wagons; i++) {
      const w = i ? WAGON.w : ENGINE.w;
      if (before) at -= way * (before.w / 2 + LINK + w / 2);
      const car = i ? this.#wagon(at, WAGON.colors[(i - 1) % WAGON.colors.length], kit) : this.#engine(at, kit);
      if (before) {
        const from = -way * (before.w / 2 + LINK / 2);
        const joint = world.createImpulseJoint(RAPIER.JointData.revolute({ x: from, y: 0.15 }, { x: way * (w / 2 + LINK / 2), y: 0.15 }), before.body, car.body, true);
        joint.setContactsEnabled(false);
        const hook = new THREE.Mesh(lineGeometry([{ x: way * (w / 2 - 0.1), y: 0.15 }, { x: way * (w / 2 + LINK + 0.1), y: 0.15 }], 0.14), lineMaterial(INK));
        hook.position.z = -0.1;
        car.art.add(hook);
      }
      for (const side of [-1, 1]) this.#wheel(car, side * (w / 2 - 0.62), kit);
      this.cars.push(car);
      before = car;
    }
    this.movers = [...this.cars, ...this.wheels].map(({ body, outline, art, material = 'crate' }) => ({ body, outline, art, material }));
    this.scenery = [];
  }

  #engine(x, { RAPIER, world, physics }) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, this.y + BASE).setCcdEnabled(true));
    const box = (left, right, bottom, top) => {
      const cx = ((left + right) / 2) * this.way;
      world.createCollider(RAPIER.ColliderDesc.cuboid((right - left) / 2, (top - bottom) / 2).setTranslation(cx, (bottom + top) / 2).setDensity(ENGINE.density).setFriction(0.8), body);
    };
    box(-1.55, 1.6, 0, 0.5);
    box(-0.4, 1.5, 0.5, 1.25);
    box(-1.6, -0.35, 0.5, 2.2);
    const mirrored = (points) => (this.way > 0 ? points : points.map(([px, py]) => [-px, py]).reverse()).map(([px, py]) => ({ x: px, y: py }));
    const outline = mirrored(SIDE);
    const art = outlinedShape(inset(outline, 0.06), APPLE, { movable: true, line: LINE, inner: 0.05, gap: 0.12 });
    const line = (points, width, color, closed = false) => {
      const mesh = new THREE.Mesh(lineGeometry(points.map(([px, py]) => ({ x: px * this.way, y: py })), width, { closed }), lineMaterial(color));
      mesh.position.z = 0.03;
      art.add(mesh);
    };
    const window = [[-1.3, 1.2], [-0.65, 1.2], [-0.65, 1.8], [-1.3, 1.8]];
    const glass = new THREE.Mesh(fillGeometry(mirrored(window)), lineMaterial(PAPER));
    glass.position.z = 0.025;
    art.add(glass);
    line(window, 0.08, INK, true);
    line([[-0.3, 0.5], [1.45, 0.5]], 0.06, INK);
    for (const px of [0.15, 0.95]) line([[px, 0.55], [px, 1.18]], 0.1, DOOR);
    line([[0.72, 1.62], [1.13, 1.62]], 0.12, DOOR);
    // The key to wind it up is on its back.
    line([[-1.5, 0.7], [-1.95, 0.7]], 0.12, INK);
    line([[-1.95, 0.45], [-1.95, 0.95]], 0.22, INK);
    line([[-1.95, 0.45], [-1.95, 0.95]], 0.11, STEEL);
    art.position.z = 1;
    physics.track(body, art);
    return { body, outline, art, w: ENGINE.w, home: { x, y: this.y + BASE } };
  }

  #wagon(x, color, { RAPIER, world, physics }) {
    const { w, h, floor, wall, density } = WAGON;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, this.y + BASE).setCcdEnabled(true));
    const box = (cx, cy, bw, bh) => world.createCollider(RAPIER.ColliderDesc.cuboid(bw / 2, bh / 2).setTranslation(cx, cy).setDensity(density).setFriction(1), body);
    box(0, floor / 2, w, floor);
    for (const side of [-1, 1]) box(side * (w / 2 - wall / 2), (floor + h) / 2, wall, h - floor);
    const [a, b] = [w / 2, w / 2 - wall];
    const outline = [[-a, 0], [a, 0], [a, h], [b, h], [b, floor], [-b, floor], [-b, h], [-a, h]].map(([px, py]) => ({ x: px, y: py }));
    // Its side is drawn lower than its ends, so that what it carries can be seen.
    const e = 0.06;
    const drawn = [[-a, 0], [a, 0], [a, h], [b, h], [b, floor], [-b, floor], [-b, h], [-a, h]].map(([px, py]) => ({ x: px - Math.sign(px) * (Math.abs(px) === a ? e : -e * 0.2), y: py + (py === 0 ? e : py === h ? -e : 0) }));
    const art = outlinedShape(drawn, color, { movable: true, line: 0.11, inner: 0.03, gap: 0.08 });
    art.position.z = 1;
    physics.track(body, art);
    return { body, outline, art, w, home: { x, y: this.y + BASE } };
  }

  #wheel(car, offset, { RAPIER, world, physics }) {
    const home = { x: car.home.x + offset, y: this.y + WHEEL.r };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(home.x, home.y).setCcdEnabled(true));
    world.createCollider(RAPIER.ColliderDesc.ball(WHEEL.r).setDensity(WHEEL.density).setFriction(WHEEL.grip), body);
    const joint = world.createImpulseJoint(RAPIER.JointData.revolute({ x: offset, y: WHEEL.r - BASE }, { x: 0, y: 0 }), car.body, body, true);
    joint.setContactsEnabled(false);
    const outline = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * WHEEL.r, y: Math.sin(t) * WHEEL.r }));
    const art = outlinedShape(outline.map(({ x, y }) => ({ x: x * 0.85, y: y * 0.85 })), WOOD, { movable: true, line: 0.12, inner: 0.035, gap: 0.09 });
    for (const t of [0, Math.PI / 2]) {
      const spoke = new THREE.Mesh(lineGeometry([-1, 1].map((s) => ({ x: Math.cos(t) * s * WHEEL.r * 0.62, y: Math.sin(t) * s * WHEEL.r * 0.62 })), 0.06), lineMaterial(INK));
      spoke.position.z = 0.03;
      art.add(spoke);
    }
    art.position.z = 1.1;
    physics.track(body, art);
    this.wheels.push({ body, outline, art, joint, home, material: 'plank' });
  }

  /** The engine, or the first wagon if there is none. */
  get head() {
    return this.cars[0];
  }

  /** Whether the player is close enough to wind it up, which they are in the first wagon too. */
  isNear(at) {
    const { x, y } = this.head.body.translation();
    return Math.abs(at.x - x) < 4.6 && Math.abs(at.y - y) < 3.2;
  }

  /** Whether it is seen to have left, in a replay as well. */
  get hasLeft() {
    return Math.abs(this.head.art.position.x - this.head.home.x) > 0.5;
  }

  /** Before the physics step. */
  move(dt, isOpen) {
    if (this.free) return;
    const { x } = this.head.body.translation();
    const isThere = this.to !== null && (x - this.to) * this.way > 0;
    const spin = isOpen && !isThere ? -this.speed / WHEEL.r : 0;
    if (spin === this.spin) return;
    this.spin = spin;
    for (const { joint } of this.wheels) joint.configureMotorVelocity(spin, spin ? MOTOR : BRAKE);
    for (const { body } of [...this.cars, ...this.wheels]) body.wakeUp();
  }

  settle() {}

  render(dt) {
    const { x } = this.head.art.position;
    if (dt > 0) this.pace = Math.abs(x - (this.last ?? x)) / dt;
    this.last = x;
  }

  reset() {
    this.used = false;
    this.pace = 0;
    this.last = null;
    for (const { body, home } of [...this.cars, ...this.wheels]) this.physics.place(body, home);
  }
}

/** Rails on the ground, only to look at: { x, y, w }, from x to x + w. */
export function railsArt({ x, y, w }) {
  const group = new THREE.Group();
  const add = (points, width, color, z) => {
    const mesh = new THREE.Mesh(lineGeometry(points, width), lineMaterial(color));
    mesh.position.z = z;
    group.add(mesh);
  };
  const count = Math.max(1, Math.floor(w / 0.9));
  for (let i = 0; i < count; i++) {
    const at = x + (w * (i + 0.5)) / count;
    add([{ x: at - 0.2, y: y - 0.2 }, { x: at + 0.2, y: y - 0.2 }], 0.26, INK, 0);
    add([{ x: at - 0.2, y: y - 0.2 }, { x: at + 0.2, y: y - 0.2 }], 0.13, WOOD, 0.01);
  }
  add([{ x: x + 0.06, y: y - 0.05 }, { x: x + w - 0.06, y: y - 0.05 }], 0.17, INK, 0.02);
  add([{ x: x + 0.08, y: y - 0.05 }, { x: x + w - 0.08, y: y - 0.05 }], 0.07, STEEL, 0.03);
  group.position.z = 0.6;
  return group;
}
