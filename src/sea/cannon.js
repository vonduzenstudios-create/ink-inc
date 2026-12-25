import { Group } from 'three';
import { outlinedShape } from '../art/lines.js';
import { DOOR, INK, WOOD } from '../art/palette.js';
import { emit } from '../core/events.js';
import { brush, flat, ring } from './parts.js';

const IRON = 0x5d6678;
const THICK = 0.3;
const WAIT = 0.75; // seconds from when its fuse catches fire until it goes off
const RESTS = 1.2; // seconds until it can go off again
const CATCHES = 0.8; // metres from the fuse at which something that burns lights it
const RECOIL = 0.3; // metres
const ROLLS_BACK = 3; // how fast it comes forward again, per second
const FULL = 160; // kilograms that it still throws with all its power
const LOADS = 0.55; // of its length that is open on top with `loads: true`
const WIDE = 1.6; // metres of bore from which on the fuse is at the back and not on top, where a line lies against it
const PLAYER = 1.4; // times the speed for the player, whom gravity pulls down harder, so that they land in the same place

/**
 * A cannon that shoots whatever lies in it, the player too: { x, y, angle, power, bore, long, loads, hidden }. (x, y) is the middle of the bottom of
 * its bore, and `angle` where it points, in radians from level to the right. `power` is in metres per second. It goes off a moment after
 * something burning touches the fuse at its back, as often as that happens. With `loads: true` it is
 * open on top at the back, for balls that roll in. With `hidden: true` there is no barrel, only the
 * place and what it does, for something else that throws, and `fuse: { x, y }` is where that catches fire.
 */
export class Cannon {
  #age = -1; // seconds since the fuse was lit
  #rest = 0;
  #back = 0;
  #wasBack = false;

  constructor({ x, y, angle = 0.6, power = 16, bore = 1.1, long = 2.6, hidden = false, loads = false, fuse = null }, { RAPIER, world, physics }) {
    Object.assign(this, { x, y, angle, power, bore, long, hidden, physics });
    this.way = { x: Math.cos(angle), y: Math.sin(angle) };
    const up = Math.cos(angle) < -0.01 ? -1 : 1; // which side of the barrel is its top
    /** Where the fuse sticks out. */
    const isWide = bore >= WIDE || loads;
    this.fuse = fuse ?? (isWide ? this.#at(-THICK - 0.5, 0) : this.#at(0.1, up * (bore / 2 + THICK + 0.2)));
    this.movers = [];
    this.scenery = [];
    if (hidden) return;
    const [half, out] = [bore / 2, bore / 2 + THICK];
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y).setRotation(angle));
    const box = (left, right, bottom, top) => world.createCollider(RAPIER.ColliderDesc.convexHull(flat([{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }])).setFriction(0.15), this.body);
    // With `loads` its top side, or the lower one if that is on top, starts further up.
    const from = (s) => (loads && s === up ? long * LOADS : -THICK);
    box(from(1), long, half, out);
    box(from(-1), long, -out, -half);
    box(-THICK - 0.05, 0, -out, out);
    this.outline = [[-THICK, -out], [long, -out], [long, -half], [0, -half], ...(loads ? [[0, half]] : [[0, half], [long, half], [long, out]]), [-THICK, loads ? half : out]].map(([px, py]) => ({ x: px, y: py * up }));
    if (up < 0) this.outline.reverse();
    this.art = outlinedShape(this.outline, IRON, { movable: true, line: 0.12, inner: 0.04, gap: 0.1 });
    const { line, fill } = brush(this.art);
    if (loads) {
      const lid = [[long * LOADS, half], [long, half], [long, out], [long * LOADS, out]].map(([px, py]) => [px, py * up]);
      if (up < 0) lid.reverse();
      fill(lid, IRON);
      line(lid, 0.12, INK, 0.03, true);
    }
    for (const s of [-1, 1]) {
      line([[long - 0.12, s * (half + 0.06)], [long - 0.12, s * (out + 0.03)]], 0.22, INK);
      line([[long - 0.12, s * (half + 0.08)], [long - 0.12, s * out]], 0.1, DOOR, 0.04);
      line([[long * 0.42, s * (half + 0.08)], [long * 0.42, s * (out - 0.06)]], 0.09, DOOR, 0.04);
    }
    line([[-THICK - 0.12, 0]], 0.42, INK, -0.02);
    const string = isWide ? [[-THICK - 0.2, 0], [-THICK - 0.45, 0.06], [-THICK - 0.6, 0]] : [[0.1, up * out], [0.06, up * (out + 0.14)], [0.14, up * (out + 0.27)]];
    line(string, 0.08, INK);
    line([string[2]], 0.13, DOOR, 0.04);
    this.art.position.z = 1.2;
    physics.track(this.body, this.art);
    this.movers = [{ body: this.body, outline: this.outline, art: this.art, material: 'steel' }];

    const wheel = new Group();
    const on = brush(wheel);
    const r = Math.min(0.62, bore * 0.55);
    on.fill(ring(0, 0, r), WOOD, 0);
    on.line(ring(0, 0, r), 0.13, INK, 0.02, true);
    for (const t of [0.3, 1.35, 2.4]) on.line([[-Math.cos(t) * r, -Math.sin(t) * r], [Math.cos(t) * r, Math.sin(t) * r]], 0.07, INK, 0.01);
    on.line([[0, 0]], 0.24, DOOR, 0.03);
    const axle = this.#at(long * 0.22, -up * (out - 0.05));
    wheel.position.set(axle.x, axle.y, 1.5);
    this.scenery = [wheel];
  }

  /** A place along the barrel and across it. */
  #at(along, across) {
    const { x, y, way } = this;
    return { x: x + way.x * along - way.y * across, y: y + way.y * along + way.x * across };
  }

  /** Whether the fuse burns now. */
  get isLit() {
    return this.#age >= 0;
  }

  /** Something burns at these places: [{ x, y }]. */
  warm(spots) {
    if (this.#age >= 0 || this.#rest > 0) return;
    if (!spots.some((spot) => Math.hypot(spot.x - this.fuse.x, spot.y - this.fuse.y) < CATCHES)) return;
    this.#age = 0;
    emit('sound', { name: 'ignite', ...this.fuse });
  }

  /** Before the physics step. `loads` are all loose bodies, and the motor is the player's, or null. */
  move(dt, { loads, motor }) {
    this.#rest = Math.max(0, this.#rest - dt);
    if (this.#age >= 0) this.#age += dt;
    if (this.#age > WAIT) this.#fire(loads, motor);
    if (!this.#back) return;
    this.#back = this.#back < 0.004 ? 0 : this.#back * Math.exp(-ROLLS_BACK * dt);
    this.body?.setNextKinematicTranslation({ x: this.x - this.way.x * this.#back, y: this.y - this.way.y * this.#back });
  }

  #holds(at) {
    const [dx, dy] = [at.x - this.x, at.y - this.y];
    const along = dx * this.way.x + dy * this.way.y;
    const across = dy * this.way.x - dx * this.way.y;
    return along > -0.2 && along < this.long + 0.35 && Math.abs(across) < this.bore / 2 + 0.05;
  }

  #fire(loads, motor) {
    this.#age = -1;
    this.#rest = RESTS;
    this.#back = RECOIL;
    const { power, way } = this;
    for (const body of loads) {
      if (!body.isDynamic() || !this.#holds(body.worldCom())) continue;
      const speed = power * Math.min(1, FULL / body.mass());
      body.setLinvel({ x: way.x * speed, y: way.y * speed }, true);
      body.setAngvel(0, true);
    }
    if (motor && this.#holds(motor.body.translation())) motor.launch({ x: way.x * power * PLAYER, y: way.y * power * PLAYER }, { steers: this.hidden });
    if (this.hidden) this.#bang();
  }

  #bang() {
    emit('burnUp', { ...this.#at(this.long + 0.3, 0), bang: 1.4, rocket: false });
  }

  /** It is heard and seen when the barrel jumps back, which replays show too. */
  render() {
    if (this.hidden) return;
    const { x, y } = this.art.position;
    const isBack = Math.hypot(x - this.x, y - this.y) > RECOIL / 2;
    if (isBack && !this.#wasBack) this.#bang();
    this.#wasBack = isBack;
  }

  reset() {
    this.#age = -1;
    this.#rest = this.#back = 0;
    this.#wasBack = false;
    if (this.body) this.physics.place(this.body, this);
  }
}
