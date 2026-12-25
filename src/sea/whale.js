import { Color, Group } from 'three';
import { outlinedShape } from '../art/lines.js';
import { INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { InkStrokes } from '../player/inkStrokes.js';
import { brush, flat, shape } from './parts.js';

const BLUE = 0x5b86bd;
const RISES = 2.2; // seconds that it takes to come up, and to go down again
const PUFFS = 0.22; // metres that it swells up while it spouts, which is how a replay knows
const SPOUTS = 1.3; // seconds
const HOLE = { x: 0.2, wide: 0.9, high: 1.6 }; // as a share of its length from the middle, and the room over it that the water throws up
const PLAYER_GRAVITY = 38.6;
const WATER = [new Color(0xffffff), new Color(0x8cc6f2), new Color(INK)];

/**
 * A whale that comes up for air and dives again, over and over: { x, y, w, deep, up, down, phase, spout, flip }. (x, y) is the middle of its
 * back when it is up, `w` its length, and `deep` how far down it dives. It stays up for `up` seconds and down for `down`. At the end
 * of its time up it spouts, and whatever is over its blowhole is thrown up at `spout` metres per second. `phase` is
 * how many seconds into that it starts, from when it begins to come up. It is made of nothing that hurts, but it takes its riders down with it.
 */
export class Whale {
  #time = 0;
  #drops = [];
  #spray = 0;
  #isSpouting = false;

  constructor({ x, y, w = 9, deep = 4, up = 5, down = 3, phase = 0, spout = 18, flip = false }, { RAPIER, world, physics }) {
    Object.assign(this, { x, y, w, deep, up, down, phase, spout, physics });
    const side = flip ? -1 : 1;
    this.side = side;
    const s = w / 9;
    const back = [[4.4, -1.5], [4.2, -0.75], [3.6, -0.22], [2.6, 0], [0.2, 0], [-1.6, -0.12], [-2.8, -0.55], [-3.6, -1.1]];
    const belly = [[-3.4, -1.75], [-2.2, -2.35], [0, -2.9], [2.4, -2.95], [3.8, -2.5]];
    const tail = [[-3.6, -1.1], [-4.1, -0.7], [-4.95, 0.25], [-5.05, 0.6], [-4.4, 0.35], [-4.1, 0.75], [-3.75, 0.85], [-3.75, 0.2], [-3.55, -0.55], [-2.8, -0.55]];
    const scaled = (points) => points.map(([px, py]) => [px * s, py * s]);
    const hull = scaled([...belly, ...back]);
    this.home = { x, y: y - deep };
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.home.x, this.home.y));
    world.createCollider(RAPIER.ColliderDesc.convexHull(flat(shape(hull, side))).setFriction(1), this.body);
    this.outline = shape(scaled([...belly, ...back.slice(0, 7), ...tail.slice(1, 9).toReversed()]), side);
    this.art = new Group();
    this.art.add(outlinedShape(this.outline, BLUE, { movable: true, line: 0.16, inner: 0.05, gap: 0.15 }));
    const { line, fill } = brush(this.art, side);
    fill(scaled([[-2.2, -2.2], [0, -2.72], [2.4, -2.78], [3.7, -2.35], [4.15, -1.72], [2.6, -1.95], [0.4, -2]]), 0xf3f7fb);
    line(scaled([[4.25, -1.62], [2.7, -1.88], [2.1, -1.6]]), 0.09, INK);
    for (const k of [0, 1, 2]) line(scaled([[3.3 - k * 0.1, -2.1 - k * 0.2], [1.2 - k * 0.3, -2.1 - k * 0.2]]), 0.05, INK);
    line(scaled([[2.3, -1.05]]), 0.36 * s, INK);
    line(scaled([[2.35, -0.99]]), 0.13 * s, 0xffffff, 0.04);
    line(scaled([[2.05, -0.72], [2.35, -0.64], [2.62, -0.74]]), 0.07, INK);
    const fin = scaled([[0.9, -1.8], [1.4, -1.9], [0.5, -2.75], [-0.5, -3], [-0.2, -2.5]]);
    fill(fin.toReversed(), BLUE, 0.035);
    line(fin, 0.12, INK, 0.04, true);
    line(scaled([[HOLE.x * 9 - 0.3, 0.02], [HOLE.x * 9 + 0.3, 0.02]]), 0.12, INK, 0.05);
    this.art.position.z = 0.8;
    physics.track(this.body, this.art);
    this.movers = [{ body: this.body, outline: this.outline, art: this.art, material: 'hollow' }];
    this.strokes = new InkStrokes({ capacity: 9000 });
    this.strokes.mesh.position.z = 5;
    this.scenery = [this.strokes.mesh];
    this.reset();
  }

  /** How high its back is over where it dives to, and whether it spouts. */
  #at(time) {
    const all = RISES * 2 + this.up + this.down;
    const t = time % all;
    const ease = (k) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, k)))) / 2;
    if (t > RISES + this.up) return { y: this.deep * (1 - ease((t - RISES - this.up) / RISES)), spouts: false };
    const into = t - (RISES + this.up - SPOUTS);
    const spouts = into > 0 && t < RISES + this.up;
    const swell = PUFFS * ease(into / 0.15) * (1 - ease((into - SPOUTS + 0.2) / 0.2));
    return { y: this.deep * ease(t / RISES) + (into > 0 ? swell : 0), spouts };
  }

  /** Where the water comes out, as it is drawn. */
  #hole({ x, y }) {
    return { x: x + this.side * HOLE.x * this.w, y };
  }

  move(dt, { loads, motor }) {
    this.#time += dt;
    const { y, spouts } = this.#at(this.#time);
    this.body.setNextKinematicTranslation({ x: this.x, y: this.home.y + y });
    if (!spouts) return;
    const hole = this.#hole(this.body.translation());
    const isOver = (p, low) => Math.abs(p.x - hole.x) < HOLE.wide && p.y - low > hole.y - 0.5 && p.y - low < hole.y + HOLE.high;
    for (const body of loads) {
      const at = body.worldCom();
      if (!body.isDynamic() || !isOver(at, 0.4)) continue;
      const { x: vx, y: vy } = body.linvel();
      body.setLinvel({ x: vx * 0.6, y: Math.max(vy, this.spout * 0.75) }, true);
    }
    if (motor && isOver(motor.body.translation(), 0.8) && motor.body.linvel().y < this.spout * 0.5) motor.launch({ x: motor.body.linvel().x * 0.4, y: this.spout }, { steers: true });
  }

  /** The water that it spouts. It is read off the artwork, which replays move too. */
  render(dt) {
    const { x, y } = this.art.position;
    const spouts = y > this.y + PUFFS * 0.4;
    const hole = this.#hole({ x, y });
    if (spouts && !this.#isSpouting) emit('splash', { ...hole, speed: 12, size: 1.6 });
    this.#isSpouting = spouts;
    this.#spray = spouts ? this.#spray + dt * 90 : 0;
    for (; this.#spray > 1 && this.#drops.length < 110; this.#spray--) {
      this.#drops.push({ x: hole.x + (Math.random() - 0.5) * 0.7, y: hole.y, vx: (Math.random() - 0.5) * 4.5, vy: this.spout * (0.65 + Math.random() * 0.4), age: 0, r: 0.1 + Math.random() * 0.16 });
    }
    this.strokes.begin();
    for (const drop of this.#drops) {
      drop.age += dt;
      drop.vy -= PLAYER_GRAVITY * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      const tail = { x: drop.x - drop.vx * 0.035, y: drop.y - drop.vy * 0.035 };
      this.strokes.line([tail, drop], (k) => drop.r * (0.7 + 0.5 * k) + 0.09, WATER[2]);
      this.strokes.line([tail, drop], (k) => drop.r * (0.7 + 0.5 * k), WATER[drop.r > 0.17 ? 1 : 0]);
    }
    this.strokes.end();
    this.#drops = this.#drops.filter((drop) => drop.y > this.home.y + this.deep - 0.6);
  }

  reset() {
    this.#time = this.phase;
    this.#drops = [];
    this.#isSpouting = false;
    this.physics.place(this.body, { x: this.x, y: this.home.y + this.#at(this.phase).y });
  }

  dispose() {
    this.strokes.dispose();
  }
}
