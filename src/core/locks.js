import * as THREE from 'three';
import { fillGeometry, inset, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { INK } from '../art/palette.js';
import { readContacts } from '../ink/contacts.js';
import { BODY } from '../player/tuning.js';
import { Belt } from './belt.js';
import { emit } from './events.js';
import { Train } from './train.js';

/*
 * Keys, gates and scales, for levels in which the way on opens from somewhere else. They belong together by
 * `lock`, one of LOCKS, which has a color and a shape so that nobody has to tell colors apart.
 *
 *   gates: [{ x, y, w, h, lock }]          (x, y) is the middle of its foot. It sinks into the ground to open
 *   keys: [{ x, y, lock }]                 picked up by touching it. It opens each gate of its lock that the player comes to
 *   scales: [{ x, y, w, needs, lock, wire }]   opens the gates of its lock for as long as `needs` kilograms rest on it. With
 *                                          several of the same lock, all have to be down. `wire` is a dotted line that shows
 *                                          where it leads: [[x, y], ...]
 *   fires, and what bursts              a fire with a `lock` opens the gates while it burns, and something with `smash` and a `lock` once it has burst
 *   belts, trains                          machines that they switch on, see belt.js and train.js
 */
export const LOCKS = {
  red: { color: 0xe5484d, shape: circle(1) },
  blue: { color: 0x4f8fd8, shape: [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]] },
  green: { color: 0x3f9d4a, shape: [[-1.05, -0.85], [1.05, -0.85], [0, 1]] },
};

const GATE = { w: 0.6, speed: 3.2, near: 2.6, left: 0.05 };
const SCALE = { w: 2.6, up: 0.22, down: 0.04, slope: 0.55, speed: 0.7, deep: 0.5 };
const LETS_GO = 0.9; // of the weight that a scale needs. Between that and all of it, it stays as it is
const SMOOTH = 8; // how fast a scale follows its load, so that a bump doesn't count
const KEY = { reach: { x: 0.85, y: 1.2 }, behind: 0.75, above: 0.75, follows: 7 };

function circle(r, n = 24) {
  return Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
}

const add = (group, geometry, color, z) => {
  const mesh = new THREE.Mesh(geometry, lineMaterial(color));
  mesh.position.z = z;
  group.add(mesh);
};

/** The shape of a lock in its color, with a black line around it. */
export function sign(lock, size) {
  const group = new THREE.Group();
  const points = LOCKS[lock].shape.map(([x, y]) => ({ x: x * size, y: y * size }));
  add(group, fillGeometry(points), LOCKS[lock].color, 0);
  add(group, lineGeometry(points, 0.06, { closed: true }), INK, 0.01);
  return group;
}

/** Slides down into the ground, and up again. It never pushes up what stands in its way. */
class Gate {
  constructor({ x, y, w = GATE.w, h, lock }, { RAPIER, world, physics }) {
    Object.assign(this, { x, y, w, h, lock, world, physics });
    this.home = { x, y: y + h / 2 };
    this.sunk = 0; // metres
    this.used = false; // a key has opened it for good
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.home.x, this.home.y));
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setFriction(0.5), this.body);
    this.shape = new RAPIER.Cuboid(w / 2 - 0.03, h / 2 - 0.05);
    this.outline = rect(-w / 2, -h / 2, w, h);
    const { color } = LOCKS[lock];
    this.art = outlinedShape(inset(this.outline, 0.07), color, { movable: true, line: 0.14, inner: 0.05, gap: 0.14 });
    for (let at = -h / 2 + 0.55; at < h / 2 - 0.3; at += 0.55) {
      if (Math.abs(at) > 0.55) add(this.art, lineGeometry([{ x: -w / 2 + 0.16, y: at }, { x: w / 2 - 0.16, y: at }], 0.05), color, 0.03);
    }
    const mark = sign(lock, Math.min(0.32, w * 0.42));
    mark.position.z = 0.05;
    this.art.add(mark);
    this.art.position.z = -0.4; // so that it disappears behind the ground
    physics.track(this.body, this.art);
  }

  get isOpen() {
    return this.sunk > this.h * 0.5;
  }

  move(dt, isOpen) {
    const goal = isOpen ? this.h - GATE.left : 0;
    if (goal === this.sunk) return;
    if (goal < this.sunk && this.#isBlocked()) return;
    if (this.sunk === 0 || this.sunk === this.h - GATE.left) emit('gate', { x: this.x, y: this.y + 1, isOpen });
    const step = GATE.speed * dt;
    this.sunk += Math.max(-step, Math.min(step, goal - this.sunk));
    this.body.setNextKinematicTranslation({ x: this.home.x, y: this.home.y - this.sunk });
    // What lay asleep against it may fall now.
    this.world.contactPairsWith(this.body.collider(0), (other) => other.parent()?.isDynamic() && other.parent().wakeUp());
  }

  /** Whether something loose stands where the closed gate is. */
  #isBlocked() {
    const other = (collider) => !collider.isSensor() && Boolean(collider.parent()?.isDynamic());
    return Boolean(this.world.intersectionWithShape(this.home, 0, this.shape, undefined, undefined, undefined, this.body, other));
  }

  reset() {
    this.sunk = 0;
    this.used = false;
    this.physics.place(this.body, this.home);
  }
}

/** A plate that weighs what rests on it, and goes down with it. */
class Scale {
  constructor({ x, y, w = SCALE.w, needs, lock, wire = null }, { RAPIER, world, physics }) {
    Object.assign(this, { x, y, needs, lock, world, physics });
    this.home = { x, y: y + SCALE.up };
    this.load = 0;
    this.isDown = false;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.home.x, this.home.y));
    const [top, foot] = [w / 2 - SCALE.slope * 0.5, w / 2 + SCALE.slope * 0.5];
    this.outline = [{ x: -foot, y: -SCALE.up }, { x: foot, y: -SCALE.up }, { x: top, y: 0 }, { x: -top, y: 0 }];
    world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(this.outline.flatMap((p) => [p.x, p.y]))).setFriction(0.9), this.body);
    const { color } = LOCKS[lock];
    this.art = new THREE.Group();
    this.art.add(outlinedShape(inset(this.outline, 0.04), color, { movable: true, line: 0.1, inner: 0.05, gap: 0.08 }));
    this.art.position.z = -0.4;
    physics.track(this.body, this.art);

    // What it needs is written on the ground under it.
    this.label = new THREE.Group();
    const mark = sign(lock, 0.24);
    const words = number(`${needs} kg`, 0.42);
    const width = words.width + 0.75;
    mark.position.set(-width / 2 + 0.24, 0, 0);
    words.group.position.set(-width / 2 + 0.75, -0.21, 0);
    this.label.add(mark, words.group);
    this.label.position.set(x, y - 0.65, 0.6);
    this.wire = wire && dotted(wire, color);
  }

  move(dt, playerWeighs) {
    const { world, body, physics } = this;
    const pull = physics.gravity.isUneven ? physics.gravity.at(this.home) : world.gravity;
    let force = 0;
    readContacts(world, body.collider(0), dt, (at, fx, fy, other) => {
      if (!other.parent()?.isDynamic()) return;
      force -= fy;
      other.parent().wakeUp(); // asleep it would weigh nothing
    });
    const weighs = playerWeighs ?? Math.max(0, force) / Math.hypot(pull.x, pull.y);
    this.load += (weighs - this.load) * (1 - Math.exp(-dt * SMOOTH));
    const isDown = this.load >= this.needs * (this.isDown ? LETS_GO : 0.98);
    if (isDown !== this.isDown) emit('scale', { x: this.x, y: this.y, isDown });
    this.isDown = isDown;
    const share = isDown ? 1 : 0.75 * Math.min(1, this.load / this.needs);
    const goal = this.home.y - (SCALE.up - SCALE.down) * share;
    const now = body.translation().y;
    const step = SCALE.speed * dt;
    if (Math.abs(goal - now) > 1e-4) body.setNextKinematicTranslation({ x: this.x, y: now + Math.max(-step, Math.min(step, goal - now)) });
  }

  reset() {
    this.load = 0;
    this.isDown = false;
    this.physics.place(this.body, this.home);
  }
}

/** Hangs in the air until the player touches it, and then comes along until it is used. */
class Key {
  group = new THREE.Group();
  #time = 0;

  constructor({ x, y, lock }) {
    Object.assign(this, { x, y, lock });
    this.isTaken = false;
    const { color } = LOCKS[lock];
    const head = circle(0.27).map(([px, py]) => ({ x: px - 0.32, y: py }));
    const bit = [{ x: -0.05, y: 0 }, { x: 0.62, y: 0 }, { x: 0.62, y: -0.24 }];
    const tooth = [{ x: 0.38, y: 0 }, { x: 0.38, y: -0.2 }];
    for (const [width, tint, z] of [[0.24, INK, 0], [0.11, color, 0.02]]) {
      add(this.group, lineGeometry(head, width, { closed: true }), tint, z);
      add(this.group, lineGeometry(bit, width), tint, z);
      add(this.group, lineGeometry(tooth, width), tint, z);
    }
    const mark = sign(lock, 0.13);
    mark.position.set(-0.32, 0, 0.03);
    this.group.add(mark);
    this.group.position.set(x, y, 1.4);
  }

  isNear({ x, y }) {
    return Math.abs(x - this.x) < KEY.reach.x && Math.abs(y - this.y) < KEY.reach.y;
  }

  take() {
    if (this.isTaken) return;
    this.isTaken = true;
    emit('key', { x: this.x, y: this.y });
  }

  /** @param isUsed whether all its gates are open, so that it is no longer needed */
  update(dt, player, isUsed) {
    this.#time += dt;
    const { position } = this.group;
    const bob = 0.09 * Math.sin(this.#time * 2.6);
    const goal = this.isTaken ? { x: player.x - KEY.behind * (player.facing ?? 1), y: player.y + KEY.above + bob } : { x: this.x, y: this.y + bob };
    const share = this.isTaken ? 1 - Math.exp(-dt * KEY.follows) : 1;
    position.x += (goal.x - position.x) * share;
    position.y += (goal.y - position.y) * share;
    this.group.visible = !(this.isTaken && isUsed);
  }

  reset() {
    this.isTaken = false;
    this.group.position.set(this.x, this.y, 1.4);
    this.group.visible = true;
  }
}

/** All keys, gates and scales of a level, and the machines that run on their own or are switched on by them. */
export class Locks {
  /** Fires on the ground, as { lock, out }. */
  hearths = [];
  /** Things that can burst, as { lock, gone }. */
  smashable = [];

  constructor({ gates = [], keys = [], scales = [], belts = [], trains = [] }, kit) {
    this.gates = gates.map((spec) => new Gate(spec, kit));
    this.scales = scales.map((spec) => new Scale(spec, kit));
    this.keys = keys.map((spec) => new Key(spec));
    this.belts = belts.map((spec) => new Belt(spec, { ...kit, color: spec.lock ? LOCKS[spec.lock].color : undefined }));
    this.trains = trains.map((spec) => new Train(spec, kit));
    /** What the level adds to its list of things that move. Only trains are moved by the physics. */
    this.movers = [
      ...this.gates.map(({ body, outline, art }) => ({ body, outline, art, material: 'steel' })),
      ...this.scales.map(({ body, outline, art }) => ({ body, outline, art, material: 'steel' })),
      ...this.machines.flatMap(({ movers }) => movers),
    ];
    this.scenery = [...this.machines.flatMap(({ scenery }) => scenery), ...this.keys.map(({ group }) => group), ...this.scales.flatMap(({ label, wire }) => (wire ? [label, wire] : [label]))];
  }

  get machines() {
    return [...this.belts, ...this.trains];
  }

  /** Call before each physics step. The motor is the player's, or null while there is none. */
  fixedUpdate(dt, motor) {
    if (!this.gates.length && !this.machines.length && !this.keys.length) return;
    const at = motor?.body.translation();
    const stands = motor?.state === 'ground' && motor.ground?.body?.handle;
    if (at) for (const key of this.keys) if (key.isNear(at)) key.take();
    for (const scale of this.scales) scale.move(dt, stands === scale.body.handle ? BODY.mass : null);
    for (const gate of this.gates) {
      const isNear = at && Math.abs(at.x - gate.x) < GATE.near && at.y > gate.y - 1 && at.y < gate.y + gate.h + 1;
      gate.used ||= Boolean(isNear) && this.keys.some(({ lock, isTaken }) => isTaken && lock === gate.lock);
      gate.move(dt, gate.used || this.#isDone(gate.lock));
    }
    for (const belt of this.belts) belt.move(dt, this.#isDone(belt.lock));
    for (const train of this.trains) {
      const winds = !train.used && at && train.isNear(at) && this.keys.some(({ lock, isTaken }) => isTaken && lock === train.lock);
      if (winds) emit('sound', { name: 'toot', x: at.x, y: at.y });
      train.used ||= Boolean(winds);
      train.move(dt, !train.lock || train.used || this.#isDone(train.lock));
    }
  }

  /** Call after each physics step. */
  settle() {
    for (const machine of this.machines) machine.settle();
  }

  /** Whether the player has the key of a lock, or everything else that opens it is done. */
  isOpen(lock) {
    return this.keys.some((key) => key.lock === lock && key.isTaken) || this.#isDone(lock);
  }

  /** Whether every scale of a color is down, every fire of it burns and all that has to burst has burst. */
  #isDone(lock) {
    const has = (thing) => thing.lock === lock;
    const all = [...this.scales.filter(has).map(({ isDown }) => isDown), ...this.hearths.filter(has).map(({ out }) => !out), ...this.smashable.filter(has).map(({ gone }) => Boolean(gone))];
    return all.length > 0 && all.every(Boolean);
  }

  /** Draw the keys. A key is used up once each of its gates has sunk and each of its trains has left. That is read off the artwork, which replays move too. */
  render(dt, player) {
    for (const machine of this.machines) machine.render(dt);
    for (const key of this.keys) {
      const own = this.gates.filter(({ lock }) => lock === key.lock);
      const trains = this.trains.filter(({ lock }) => lock === key.lock);
      const isUsed = own.every((gate) => gate.art.position.y < gate.home.y - gate.h / 2) && trains.every(({ hasLeft }) => hasLeft);
      key.update(dt, player, own.length + trains.length > 0 && isUsed);
    }
  }

  reset() {
    for (const thing of [...this.gates, ...this.scales, ...this.keys, ...this.machines]) thing.reset();
  }
}

const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/** Dots along a path, in one drawing. */
function dotted(path, color) {
  const group = new THREE.Group();
  for (let i = 1; i < path.length; i++) {
    const [[ax, ay], [bx, by]] = [path[i - 1], path[i]];
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.55));
    for (let k = 0; k < count; k++) {
      const [from, to] = [(k + 0.25) / count, (k + 0.75) / count];
      add(group, lineGeometry([from, to].map((t) => ({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t })), 0.11, { sides: 8 }), color, 0);
    }
  }
  group.position.z = 0.55;
  return group;
}

/** Strokes for what a scale has written on it, on a grid of 2 by 4. */
const GLYPHS = {
  0: [[[0.6, 0], [0, 1], [0, 3], [0.6, 4], [1.4, 4], [2, 3], [2, 1], [1.4, 0], [0.6, 0]]],
  1: [[[0.4, 3.1], [1.2, 4], [1.2, 0]]],
  2: [[[0, 3], [0.6, 4], [1.5, 4], [2, 3], [1.7, 2.1], [0, 0], [2, 0]]],
  3: [[[0, 3.6], [0.7, 4], [1.6, 3.8], [1.8, 2.8], [0.9, 2.1], [1.8, 1.6], [2, 0.8], [1.3, 0], [0.5, 0], [0, 0.5]]],
  4: [[[1.5, 0], [1.5, 4], [0, 1.3], [2.1, 1.3]]],
  5: [[[1.9, 4], [0.3, 4], [0.1, 2.3], [1.2, 2.5], [2, 1.7], [1.8, 0.5], [0.9, 0], [0, 0.4]]],
  6: [[[1.7, 4], [0.5, 2.8], [0, 1.2], [0.6, 0], [1.5, 0], [2, 0.9], [1.6, 1.9], [0.7, 1.9], [0.05, 1.2]]],
  7: [[[0, 4], [2, 4], [0.7, 0]]],
  8: [[[1, 2.1], [0.2, 2.9], [0.5, 3.9], [1.5, 3.9], [1.8, 2.9], [1, 2.1], [0, 1.1], [0.5, 0], [1.5, 0], [2, 1.1], [1, 2.1]]],
  9: [[[1.9, 2.8], [1.3, 2.1], [0.4, 2.2], [0, 3.1], [0.5, 4], [1.5, 4], [2, 3], [1.7, 1.3], [0.7, 0]]],
  k: [[[0, 0], [0, 4]], [[1.5, 2.5], [0, 1], [1.6, 0]]],
  g: [[[1.6, 2.2], [0.8, 2.6], [0, 1.6], [0.5, 0.3], [1.3, 0.4], [1.7, 1.4]], [[1.7, 2.6], [1.7, -0.7], [1, -1.4], [0.2, -1.1]]],
};

function number(text, height) {
  const group = new THREE.Group();
  const unit = height / 4;
  let x = 0;
  for (const letter of text) {
    for (const stroke of GLYPHS[letter] ?? []) {
      add(group, lineGeometry(stroke.map(([px, py]) => ({ x: (x + px) * unit, y: py * unit })), 0.085, { sides: 8 }), INK, 0);
    }
    x += letter === ' ' ? 1.2 : 2.9;
  }
  return { group, width: (x - 0.9) * unit };
}
