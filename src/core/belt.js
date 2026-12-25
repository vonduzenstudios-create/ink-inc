import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { INK, PAPER, STEEL } from '../art/palette.js';

const THICK = 0.7; // metres
const LINE = 0.14;
const ROLLER = THICK / 2 - 0.13;
const MARKS = 4; // chevrons that pass for each turn of a roller, a whole number so that they never jump
const APART = (Math.PI * 2 * ROLLER) / MARKS;
const ROLLERS = 2.6; // metres between two rollers
const RUBBER = 0x5b6472;
const GRIP = 1.4;
const SPEED_UP = 9; // metres per second squared

/**
 * A conveyor belt: { x, y, w, speed, angle, lock, stops }, with (x, y) the middle of its top side. It carries whatever lies on it to the
 * right with `speed` metres per second, or to the left if that is negative. `angle` tilts it, in radians. Without a `lock` it always
 * runs. With one it runs while the scales of that color are down, or stands still then with `stops: true`.
 */
export class Belt {
  /** How fast it is seen to run, in metres per second, for its sound. */
  pace = 0;

  constructor({ x, y, w, speed, angle = 0, lock = null, stops = false }, { RAPIER, world, physics, color = RUBBER }) {
    Object.assign(this, { x, y, w, speed, lock, stops, world, physics });
    const way = { x: Math.cos(angle), y: Math.sin(angle) };
    this.way = way;
    this.home = { x: x + (way.y * THICK) / 2, y: y - (way.x * THICK) / 2, angle };
    const half = THICK / 2;
    const arc = (cx, from) => Array.from({ length: 9 }, (_, i) => from + (i / 8) * Math.PI).map((t) => ({ x: cx + Math.cos(t) * half, y: Math.sin(t) * half }));
    this.outline = [...arc(w / 2 - half, -Math.PI / 2), ...arc(-w / 2 + half, Math.PI / 2)];

    // The body goes along with what it carries for one step, and is put back after it.
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicVelocityBased().setTranslation(this.home.x, this.home.y).setRotation(angle));
    const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(this.outline.flatMap((p) => [p.x, p.y])));
    world.createCollider(hull.setFriction(GRIP).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Max), this.body);
    this.art = outlinedShape(this.outline.map((p) => ({ x: p.x * (1 - LINE / w), y: p.y * (1 - LINE / THICK) })), color, { movable: true, line: LINE, inner: 0.05, gap: 0.1 });
    this.art.position.set(this.home.x, this.home.y, 0.3);
    this.art.rotation.z = angle;

    // Replays save how the first roller turns, and all that moves on the belt follows from that.
    this.axle = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicVelocityBased().setTranslation(...this.#along(-w / 2 + half)));
    this.roller = roller();
    this.roller.position.z = 0.5;
    physics.track(this.axle, this.roller);
    const count = Math.max(1, Math.round((w - THICK) / ROLLERS));
    this.others = Array.from({ length: count }, (_, i) => {
      const other = roller();
      const [ox, oy] = this.#along(-w / 2 + half + ((w - THICK) * (i + 1)) / count);
      other.position.set(ox, oy, 0.5);
      return other;
    });

    const room = w - THICK - 0.1;
    const marks = Math.floor(room / APART);
    const side = Math.sign(speed);
    const chevrons = Array.from({ length: marks }, (_, i) => -room / 2 + i * APART).map((at) =>
      lineGeometry([[-0.07, 0.12], [0.07, 0], [-0.07, -0.12]].map(([px, py]) => ({ x: at + side * px, y: py })), 0.07, { sides: 6 }));
    this.marks = new THREE.Mesh(mergeGeometries(chevrons), lineMaterial(PAPER));
    for (const chevron of chevrons) chevron.dispose();
    this.marks.position.z = 0.04;
    this.art.add(this.marks);

    /** What replays save. */
    this.movers = [
      { body: this.body, outline: this.outline, art: this.art, material: 'steel' },
      { body: this.axle, outline: Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 4) * ROLLER, y: Math.sin((i * Math.PI) / 4) * ROLLER })), art: this.roller, material: 'steel' },
    ];
    this.scenery = this.others;
    this.reset();
  }

  /** The place on the middle line of the belt, some metres from its middle. */
  #along(far) {
    return [this.home.x + this.way.x * far, this.home.y + this.way.y * far];
  }

  /** Before the physics step. */
  move(dt, isOpen) {
    const isOn = !this.lock || isOpen !== this.stops;
    const goal = isOn ? this.speed : 0;
    const step = SPEED_UP * dt;
    const wasOff = this.now === 0;
    this.now += Math.max(-step, Math.min(step, goal - this.now));
    this.body.setLinvel({ x: this.way.x * this.now, y: this.way.y * this.now }, this.now !== 0);
    this.axle.setAngvel(-this.now / ROLLER, this.now !== 0);
    // What lay asleep on it goes along.
    if (wasOff && this.now) this.world.contactPairsWith(this.body.collider(0), (other) => other.parent()?.isDynamic() && other.parent().wakeUp());
  }

  /** After the physics step. */
  settle() {
    if (this.now) this.body.setTranslation(this.home, false);
  }

  render(dt) {
    const { z: turn } = this.roller.rotation;
    if (dt > 0) this.pace = (Math.abs(Math.atan2(Math.sin(turn - this.turn), Math.cos(turn - this.turn))) * ROLLER) / dt;
    this.turn = turn;
    for (const other of this.others) other.rotation.z = turn;
    const far = -turn * ROLLER;
    this.marks.position.x = far - Math.floor(far / APART) * APART;
  }

  reset() {
    this.now = this.lock && !this.stops ? 0 : this.speed;
    this.turn = 0;
    this.pace = 0;
    this.physics.place(this.body, this.home);
    const [x, y] = this.#along(-this.w / 2 + THICK / 2);
    this.physics.place(this.axle, { x, y });
  }
}

/** A wheel that the belt runs over, with spokes that show how it turns. */
function roller() {
  const group = new THREE.Group();
  const add = (geometry, color, z) => {
    const mesh = new THREE.Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    group.add(mesh);
  };
  add(lineGeometry([{ x: 0, y: 0 }], ROLLER * 2 + 0.05, { sides: 24 }), INK, 0);
  add(lineGeometry([{ x: 0, y: 0 }], ROLLER * 2 - 0.09, { sides: 24 }), STEEL, 0.01);
  for (const t of [0, Math.PI / 2]) add(lineGeometry([-1, 1].map((s) => ({ x: Math.cos(t) * s * ROLLER * 0.62, y: Math.sin(t) * s * ROLLER * 0.62 })), 0.045, { sides: 6 }), INK, 0.02);
  return group;
}
