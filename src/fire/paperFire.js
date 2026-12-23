/*
 * The page itself burning. The paper is a grid of squares that heat each other. It has no artwork or
 * physics engine, so that the tests can use it on its own.
 */

export const CELL = 0.5; // metres
export const EDGE = 0.45; // metres behind the front where the paper is burned through
const DEEPEST = 4; // metres; nothing looks different further behind the front
const SOAKED = 9; // seconds beside a fire until wet paper is dry enough to burn
const DRIES = 0.15; // how fast it dries by itself, compared to that
export const FLAMES = 1.5; // metres behind the front that still flames
const FAR = 4; // metres ahead of the fire where it starts to hurry
const KEEPS_UP = 3; // it gets this many metres further ahead for each time faster
const STARTS_OVER = 1.4; // seconds in which the whole lower edge catches

/** How much a burning square heats the one next to it, seen from that one: [dx, dy, share]. Fire climbs. */
const NEIGHBOURS = [
  [0, -1, 1], [-1, -1, 0.5], [1, -1, 0.5], [-1, 0, 0.42], [1, 0, 0.42], [0, 1, 0.14], [-1, 1, 0.07], [1, 1, 0.07],
];
const FROM_BELOW = 2; // what a straight front below adds up to

export class PaperFire {
  /** Squares that caught fire or went out since they were last read: { lit: [], out: [], fresh }. */
  news = { lit: [], out: [], fresh: false };
  /** Goes up whenever something looks different. */
  revision = 0;
  /** How many times faster than its own speed it burns now. */
  hurry = 1;

  /**
   * @param paper the part of the page that can burn: { x, y, w, h, speed, wait }. (x, y) is its lower
   * left corner, and speed is how many metres the fire climbs in a second. It starts along the lower
   * edge after `wait` seconds, or only when something sets fire to it if there is no `wait`. With
   * `chases` it burns up to that many times faster while the player is far ahead of it, so that it is
   * always right behind someone quick, and someone slow can still get away.
   */
  constructor({ x, y, w, h, speed = 0.5, wait = null, chases = 1 }) {
    this.left = x;
    this.bottom = y;
    this.cols = Math.round(w / CELL);
    this.rows = Math.round(h / CELL);
    this.speed = speed;
    this.wait = wait;
    this.chases = chases;
    const count = this.cols * this.rows;
    this.heat = new Float32Array(count); // it catches fire at 1
    this.age = new Float32Array(count); // seconds since then, or -1
    this.wet = new Float32Array(count); // seconds beside a fire that it still takes to dry
    this.scorched = new Uint8Array(count); // it burned, but was put out
    // Some places burn quicker than others, always the same ones, so that the front is ragged.
    this.slow = Float32Array.from({ length: count }, (_, i) => 0.72 + 0.56 * random(i));
    this.reset();
  }

  /** A whole page again. */
  reset() {
    this.heat.fill(0);
    this.age.fill(-1);
    this.wet.fill(0);
    this.scorched.fill(0);
    this.time = 0;
    this.hurry = 1;
    this.burning = new Set();
    this.news = { lit: [], out: [], fresh: true };
    this.revision++;
  }

  get isBurning() {
    return this.burning.size > 0;
  }

  /** The square at a place, or -1 outside the paper. */
  cellAt(x, y) {
    const c = Math.floor((x - this.left) / CELL);
    const r = Math.floor((y - this.bottom) / CELL);
    return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? -1 : r * this.cols + c;
  }

  placeOf(i) {
    return { x: this.left + ((i % this.cols) + 0.5) * CELL, y: this.bottom + (Math.floor(i / this.cols) + 0.5) * CELL };
  }

  /** How many metres the front has gone past a square. Up to 1 less than 0 where it is still to come. */
  past(i) {
    return this.age[i] < 0 ? (this.heat[i] - 1) * CELL : Math.min(DEEPEST, this.age[i] * this.speed);
  }

  /** How much a square burns now, from 0 to 1, for its flames and embers. */
  glow(i) {
    return this.burning.has(i) ? 1 : 0;
  }

  /** 1 where it was put out after it had started to burn. */
  scorch(i) {
    return this.scorched[i];
  }

  /** How far the front has gone past any place, also in between squares, or -1 outside the paper. */
  depthAt(x, y) {
    const gx = (x - this.left) / CELL - 0.5;
    const gy = (y - this.bottom) / CELL - 0.5;
    if (gx < -0.5 || gy < -0.5 || gx > this.cols - 0.5 || gy > this.rows - 0.5) return -1;
    const at = (c, r) => this.past(Math.min(this.rows - 1, Math.max(0, r)) * this.cols + Math.min(this.cols - 1, Math.max(0, c)));
    const [c, r] = [Math.floor(gx), Math.floor(gy)];
    const [u, v] = [gx - c, gy - r];
    return (at(c, r) * (1 - u) + at(c + 1, r) * u) * (1 - v) + (at(c, r + 1) * (1 - u) + at(c + 1, r + 1) * u) * v;
  }

  /** True where flames stand on the paper. */
  flamesAt(x, y) {
    const i = this.cellAt(x, y);
    return i >= 0 && this.burning.has(i);
  }

  /** Something burning touches the paper, for this many seconds. */
  warm(x, y, seconds) {
    const i = this.cellAt(x, y);
    if (i < 0 || this.age[i] >= 0) return;
    if (this.wet[i] > 0) this.wet[i] -= seconds;
    else this.#heatUp(i, seconds * 2.5);
  }

  /** Water at a place: it puts out the paper, and keeps it from burning for a while. True if it was burning. */
  soak(x, y) {
    const i = this.cellAt(x, y);
    if (i < 0) return false;
    this.wet[i] = SOAKED;
    if (this.age[i] < 0) {
      if (this.heat[i]) this.revision++;
      this.heat[i] = 0;
      return false;
    }
    // Where it has burned through, there is no paper left to save.
    if (!this.burning.has(i) || this.past(i) > EDGE) return false;
    this.age[i] = -1;
    this.heat[i] = 0;
    this.scorched[i] = 1;
    this.burning.delete(i);
    this.news.out.push(i);
    this.revision++;
    return true;
  }

  /** Everything dry this close to a place catches fire at once. */
  ignite({ x, y }, reach) {
    for (let i = 0; i < this.heat.length; i++) {
      const at = this.placeOf(i);
      if (this.wet[i] <= 0 && Math.hypot(at.x - x, at.y - y) < reach) this.light(i);
    }
  }

  light(i) {
    if (this.age[i] >= 0) return;
    this.age[i] = 0;
    this.heat[i] = 1;
    this.scorched[i] = 0;
    this.burning.add(i);
    this.news.lit.push(i);
  }

  /** One step. The player's feet are at the height `ahead`, if it has someone to chase. */
  update(realDt, ahead = -Infinity) {
    const gap = ahead - this.#top();
    // In steps, so that a replay doesn't have to save it all the time.
    this.hurry = Math.round(5 * Math.min(this.chases, Math.max(1, 1 + (gap - FAR) / KEEPS_UP))) / 5;
    const dt = realDt * this.hurry;
    this.time += dt;
    if (this.wait !== null && this.time > this.wait && this.time < this.wait + STARTS_OVER + dt) this.#start();
    for (let i = 0; i < this.wet.length; i++) if (this.wet[i] > 0) this.wet[i] -= dt * DRIES;
    if (!this.burning.size) return;
    this.revision++;
    const { cols, rows, speed } = this;
    const gains = new Map();
    for (const i of this.burning) {
      const c = i % cols;
      const r = (i - c) / cols;
      for (const [dx, dy, share] of NEIGHBOURS) {
        const [nc, nr] = [c - dx, r - dy];
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const n = nr * cols + nc;
        if (this.age[n] < 0) gains.set(n, (gains.get(n) ?? 0) + share);
      }
      this.age[i] += dt;
      // It goes on for a while, long enough to heat what is beside it.
      if (this.past(i) > FLAMES) this.burning.delete(i);
    }
    for (const [i, gain] of gains) {
      const heat = Math.min(1, gain / FROM_BELOW) * dt;
      if (this.wet[i] > 0) this.wet[i] -= heat;
      else this.#heatUp(i, (heat * speed) / CELL / this.slow[i]);
    }
  }

  /** How high it has climbed. */
  #top() {
    let row = -1;
    for (const i of this.burning) row = Math.max(row, Math.floor(i / this.cols));
    return row < 0 ? Infinity : this.bottom + (row + 1) * CELL;
  }

  #heatUp(i, heat) {
    this.heat[i] += heat;
    if (this.heat[i] >= 1) this.light(i);
  }

  /** The lower edge catches here and there, and soon all along. */
  #start() {
    const share = (this.time - this.wait) / STARTS_OVER;
    for (let i = 0; i < this.cols; i++) if (this.wet[i] <= 0 && random(i * 7 + 3) <= share) this.light(i);
  }

  /** What happened since the last call. */
  read() {
    const { news } = this;
    this.news = { lit: [], out: [], fresh: false };
    return news;
  }
}

/** Always the same number from 0 to 1 for the same n. */
export function random(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
