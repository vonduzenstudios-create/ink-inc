import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { Figure } from '../player/figure.js';
import { airborne, build, idle, mix, run, skid, smooth, strideLength } from '../player/poses.js';
import { line } from './cards.js';

const RUN = 5.2; // of its own metres per second
const BLEND = 0.12; // seconds from one pose to the next

/** Waving at whoever looks at the page. */
export const wave = (time) => build({
  hipY: 0.855 + 0.012 * Math.sin(time * 9), lean: -0.04, bend: 0.02, nod: -0.16,
  near: [0.14, 0.05], far: [-0.13, 0.05],
  nearArm: { swing: 2.35 + 0.18 * Math.sin(time * 13), elbow: 0.45 + 0.4 * Math.sin(time * 13 - 0.6) },
  farArm: { swing: -0.2, elbow: 0.35 },
});

const cheer = (time) => build({
  hipY: 0.85, lean: -0.02, bend: -0.04, nod: -0.2,
  near: [0.17, 0.05], far: [-0.17, 0.05],
  nearArm: { swing: 2.5 + 0.12 * Math.sin(time * 17), elbow: 0.25 }, farArm: { swing: -2.5 - 0.12 * Math.sin(time * 17), elbow: -0.25 },
});

const stand = (x0, x1, y) => ({ x0, x1, y: typeof y === 'function' ? y : () => y });

/**
 * The stick figure, alive on something that isn't a level: it runs along lines and leaps from one
 * to another by itself. A line to stand on is made with ledge(x0, x1, y), where y can be a function of x.
 */
export class Doodle {
  static ledge = stand;
  #figure = new Figure();
  #scale;
  #time = 0;
  #phase = 0;
  #still = 0;
  #turn = 1;
  #leap = null; // { from, to, ledge, age, seconds, high }
  #goal = null; // { ledge, x }
  #shown = null;
  #from = null;
  #blend = 1;
  #act = '';
  gesture = null; // 'wave', 'cheer' or 'teeter' while it stands
  onStep = () => {};

  /** @param tall how much higher than wide it is drawn, for a page that is seen at a slant */
  constructor({ scale = 2, tall = 1 } = {}) {
    this.#scale = scale;
    this.root = new THREE.Group();
    this.root.scale.set(scale, scale * tall, scale);
    this.root.add(this.#figure.mesh);
  }

  place(ledge, x, facing = 1) {
    this.ledge = ledge;
    this.x = x;
    this.facing = this.#turn = facing;
    this.#leap = this.#goal = null;
    this.#shown = null;
    this.#still = 0;
  }

  get isBusy() {
    return Boolean(this.#leap || this.#goal);
  }

  goTo(ledge, x) {
    this.#goal = { ledge, x: Math.min(ledge.x1, Math.max(ledge.x0, x)) };
  }

  /** Jump on the spot. */
  hop(high = 1.6) {
    if (!this.#leap) this.#jump(this.ledge, this.x, high);
  }

  #jump(ledge, x, high) {
    const from = { x: this.x, y: this.ledge.y(this.x) };
    const to = { x, y: ledge.y(x) };
    const top = Math.max(from.y, to.y) + high;
    const fall = 26 * this.#scale * 0.8;
    const up = Math.sqrt((2 * (top - from.y)) / fall);
    const down = Math.sqrt((2 * (top - to.y)) / fall);
    this.#leap = { from, to, ledge, age: 0, up, seconds: up + down, top, fall };
    if (Math.abs(to.x - from.x) > 0.3) this.facing = Math.sign(to.x - from.x);
    this.onStep('jump');
  }

  update(dt) {
    this.#time += dt;
    let y;
    let act = 'stand';
    let pose;
    if (this.#leap) {
      const leap = this.#leap;
      leap.age += dt;
      const k = Math.min(1, leap.age / leap.seconds);
      this.x = leap.from.x + (leap.to.x - leap.from.x) * k;
      const past = Math.min(leap.age, leap.seconds) - leap.up;
      y = leap.top - (leap.fall * past * past) / 2;
      act = 'air';
      pose = airborne(Math.max(-1, Math.min(1, -past / 0.3)), this.#time, 0);
      if (k === 1) {
        this.ledge = leap.ledge;
        this.#leap = null;
        this.#still = 0;
        this.onStep('land');
      }
    } else if (this.#goal) {
      const { ledge, x } = this.#goal;
      const isThere = ledge === this.ledge;
      // Leap from as near as this line goes, if it is worth the way.
      const target = isThere ? x : Math.min(this.ledge.x1, Math.max(this.ledge.x0, x));
      const off = target - this.x;
      const step = RUN * this.#scale * dt;
      if (Math.abs(off) > step && (isThere || Math.abs(off) > 6 * this.#scale)) {
        this.facing = Math.sign(off);
        this.x += this.facing * step;
        const before = Math.floor(this.#phase * 2);
        this.#phase += (RUN * dt) / strideLength(RUN);
        if (Math.floor(this.#phase * 2) !== before) this.onStep('step');
        act = 'run';
        pose = run(this.#phase, RUN);
        this.#still = 0;
      } else if (isThere) {
        this.x = target;
        this.#goal = null;
      } else {
        const near = Math.min(ledge.x1, Math.max(ledge.x0, Math.abs(x - this.x) > 5 * this.#scale ? this.x + Math.sign(x - this.x) * 5 * this.#scale : x));
        this.#jump(ledge, near, 0.8 * this.#scale);
      }
    }
    y ??= this.ledge.y(this.x);
    if (!pose) {
      this.#still += dt;
      act = this.gesture ?? 'stand';
      if (act === 'wave') pose = wave(this.#time);
      else if (act === 'cheer') pose = cheer(this.#time);
      else if (act === 'teeter') pose = mix(skid(0.8), airborne(-1, this.#time, 0), 0.35 + 0.25 * Math.sin(this.#time * 15));
      else pose = idle(this.#time, this.#still);
    }
    if (act !== this.#act) {
      this.#act = act;
      this.#from = this.#shown;
      this.#blend = 0;
    }
    this.#blend = Math.min(1, this.#blend + dt / BLEND);
    this.#shown = this.#from ? mix(this.#from, pose, smooth(this.#blend)) : pose;
    this.#turn += Math.max(-dt / 0.05, Math.min(dt / 0.05, this.facing - this.#turn));
    this.#figure.draw(this.#shown, this.#turn, this.#time);
    this.root.position.x = this.x;
    this.root.position.y = y;
  }

  dispose() {
    this.#figure.dispose();
  }
}

/** The figure as lines to be drawn one by one, from the head down: [{ mesh, points }], in its own metres. */
export function doodleLines(pose = idle(0, 0)) {
  const figure = new Figure(() => ({}));
  const real = figure.strokes;
  const found = [];
  figure.strokes = {
    begin() {}, end() {}, fan() {}, disc() {}, triangle() {},
    line: (points, width) => found.push({ points: points.map(({ x, y }) => [x, y]), width: width(0.5) }),
  };
  figure.draw(pose, 1, 0);
  real.dispose();
  const highest = ({ points }) => Math.max(...points.map(([, y]) => y));
  return found
    .filter(({ width }) => width > 0.06) // without the coloured lines inside
    .sort((a, b) => highest(b) - highest(a))
    .map(({ points, width }) => ({ points, mesh: line(points, { width, color: INK }) }));
}
