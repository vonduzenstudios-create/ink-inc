import { containsPoint } from '../ink/geometry.js';
import { WATER_DENSITY } from './pool.js';
import { Shell, touch } from './shell.js';

export const DROP = 0.14; // metres between neighbouring drops at rest
export const DROP_AREA = DROP ** 2; // square metres of water that each one stands for
export const MOST_DROPS = 1800;

const RADIUS = DROP / 2;
// Closer to drawings, because ink is only a little heavier than water, and lines would float on the gap.
const CLOSE = RADIUS * 0.5;
const MASS = DROP_AREA * WATER_DENSITY;
const REACH = DROP * 2.15; // how far apart drops still feel each other
const SUBSTEPS = 3;
const PASSES = 2; // over all pairs of drops in each substep, to press them apart
const SOFTNESS = 0.6; // keeps lone pairs from being thrown apart
const CROWDED = 1 - (0.75 * DROP) / REACH; // drops nearer than three quarters of the usual distance always push each other away
const COHESION = 0.05; // how much drops pull together where water is thin, which keeps a falling blob whole
const MOST_OVER = 0.4; // how much too full counts, so that squeezed water swells back instead of bursting
const CROWD_PUSH = 0.25;
const THICKNESS = 0.06; // share of the difference in speed that neighbours lose in a step
const GRIP = 0.015; // the same for a drop that slides along something
const FASTEST = 15; // metres per second
const CARRIED = 1.5; // see #weigh
const STILL = 0.12; // metres per second; slower water counts as at rest
const REST = 45; // steps that everything must be still before water stops being worked out
const NUDGE = 5e-4; // metres an object must move to count
const WADE_DRAG = 0.12; // share of the player's speed that water around their legs takes on in a step

/** How much closer pieces count for more. q is the distance as a share of REACH. */
const weight = (q) => (1 - q) * (1 - q);

const SETTLING = 0.89;

/** What `weight` adds up to for a drop in the middle of calm water. */
const CALM = (() => {
  let sum = 0;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) sum += weight(Math.min(1, (Math.hypot(i, j) * DROP) / REACH));
  // Drops at rest don't lie in rows like that, and end up a little closer together.
  return sum * SETTLING;
})();

/**
 * Water that the player paints: many small drops that push each other apart until they take up
 * the room that water should (position based fluids). It falls, runs downhill, sloshes and
 * collects in anything that can hold it. Nothing here knows what a bucket is: drops push on
 * whatever they touch, and the sum of that is the weight of water in a bucket, what floats a
 * boat in it, and what turns a water wheel.
 *
 * Objects are described in weather.js. Without a body they still push the water around.
 */
export class Paint {
  count = 0;
  x = new Float64Array(MOST_DROPS);
  y = new Float64Array(MOST_DROPS);
  vx = new Float64Array(MOST_DROPS);
  vy = new Float64Array(MOST_DROPS);
  /** Where drops were one step earlier, for drawing in between. */
  beforeX = new Float64Array(MOST_DROPS);
  beforeY = new Float64Array(MOST_DROPS);
  /** Which pigment each carries, from 0 to 1, or POND from gates.js for water out of a pool. Only for show. */
  tint = new Float64Array(MOST_DROPS);

  /** Drops of a stroke that is still being painted: { x, y, tint }. They hang there until letGo(). */
  hanging = [];

  /** Where pools border on holes that drops can be in, see gates.js. */
  gates = [];

  #fromX = new Float64Array(MOST_DROPS);
  #fromY = new Float64Array(MOST_DROPS);
  #press = new Float64Array(MOST_DROPS);
  #moveX = new Float64Array(MOST_DROPS);
  #moveY = new Float64Array(MOST_DROPS);
  #shells = new Map(); // key: { shell, shape, from, to, solid, pushes, felt }
  #pairs = { a: new Int32Array(8192), b: new Int32Array(8192), nearX: new Float64Array(8192), nearY: new Float64Array(8192), count: 0 };
  #heads = new Int32Array(4096);
  #next = new Int32Array(MOST_DROPS);
  #cols = new Int32Array(MOST_DROPS);
  #rows = new Int32Array(MOST_DROPS);

  #calm = 0; // steps since anything moved
  #known = 0; // how many drops there were in the last step

  constructor(solids, gravity = 20, bottom = -Infinity) {
    this.gravity = gravity;
    this.bottom = bottom;
    this.setGround(solids);
  }

  /** The ground has another shape now: [{ points }], counter-clockwise. */
  setGround(solids) {
    this.solids = solids;
    this.#calm = 0;
    this.ground = new Shell(solids.map(({ points }) => ({ points, closed: true, width: 0 })), true);
  }

  /** Square metres of water. */
  get area() {
    return this.count * DROP_AREA;
  }

  reset() {
    this.count = 0;
    this.hanging = [];
    this.#shells.clear();
  }

  /** Add a drop. Returns false if there are too many already. */
  add(x, y, vx = 0, vy = 0, tint = 0.5) {
    if (this.count >= MOST_DROPS) return false;
    const i = this.count++;
    this.x[i] = this.beforeX[i] = x;
    this.y[i] = this.beforeY[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.tint[i] = tint;
    return true;
  }

  get isFull() {
    return this.count + this.hanging.length >= MOST_DROPS;
  }

  /** The drop nearest to a place, or -1 if there is none within reach. */
  nearest(x, y, reach) {
    let best = -1;
    for (let i = 0; i < this.count; i++) {
      const d = Math.hypot(this.x[i] - x, this.y[i] - y);
      if (d < reach) [best, reach] = [i, d];
    }
    return best;
  }

  /** Add a drop that hangs in place. Returns false if there are too many already. */
  hang(x, y, tint) {
    if (this.count + this.hanging.length >= MOST_DROPS) return false;
    this.hanging.push({ x, y, tint });
    return true;
  }

  /** Let everything that hangs fall. */
  letGo() {
    for (const { x, y, tint } of this.hanging) this.add(x, y, 0, 0, tint);
    this.hanging = [];
  }

  /** Take a drop away. The last one gets its number. */
  remove(i) {
    const last = --this.count;
    for (const list of [this.x, this.y, this.vx, this.vy, this.beforeX, this.beforeY, this.tint]) list[i] = list[last];
  }

  isInGround(x, y) {
    return this.solids.some(({ points }) => containsPoint(points, { x, y }));
  }

  /** True if there is no ground, crate or line here. */
  isOpen(x, y) {
    if (this.ground.touches(x, y, RADIUS) || this.isInGround(x, y)) return false;
    for (const { shell, to, solid } of this.#shells.values()) {
      const cos = Math.cos(to.angle);
      const sin = Math.sin(to.angle);
      const lx = (x - to.x) * cos + (y - to.y) * sin;
      const ly = (y - to.y) * cos - (x - to.x) * sin;
      if (shell.touches(lx, ly, RADIUS) || (solid && solid.some((points) => containsPoint(points, { x: lx, y: ly })))) return false;
    }
    return true;
  }

  /** True if a line, crate or loose piece of land is within this many metres. */
  isBeside(x, y, reach) {
    for (const { shell, to } of this.#shells.values()) {
      const cos = Math.cos(to.angle);
      const sin = Math.sin(to.angle);
      if (shell.touches((x - to.x) * cos + (y - to.y) * sin, (y - to.y) * cos - (x - to.x) * sin, reach)) return true;
    }
    return false;
  }

  /** True if a drop fits between the ground here, whatever else there is. */
  isFree(x, y) {
    return !this.ground.touches(x, y, RADIUS * 0.7) && !this.isInGround(x, y);
  }

  /** True if there is already a drop here. */
  isTaken(x, y) {
    if (this.hanging.some((drop) => Math.hypot(drop.x - x, drop.y - y) < DROP)) return true;
    for (let i = 0; i < this.count; i++) if (Math.abs(this.x[i] - x) < DROP && Math.hypot(this.x[i] - x, this.y[i] - y) < DROP) return true;
    return false;
  }

  /** How full of water a place is: about 1 in the middle of it, and 0 where there is none. */
  fullnessAt(x, y) {
    let sum = 0;
    for (let i = 0; i < this.count; i++) {
      const dx = this.x[i] - x;
      const dy = this.y[i] - y;
      const square = dx * dx + dy * dy;
      if (square < REACH * REACH) sum += weight(Math.sqrt(square) / REACH);
    }
    return sum / CALM;
  }

  /** True while any of it still flows. */
  get isMoving() {
    let fast = 0;
    for (let i = 0; i < this.count; i++) if (this.vx[i] ** 2 + this.vy[i] ** 2 > STILL ** 2) fast++;
    return fast > 2 + this.count * 0.02;
  }

  /** What water does to an object: [{ owner, fx, fy, torque }], about its origin. */
  pushesOn(key) {
    return this.#shells.get(key)?.pushes ?? [];
  }

  /** Legs that walk through water take some of it along. The player is a box { x, y, vx, vy, halfWidth, halfHeight }. */
  wade({ x, y, vx, vy, halfWidth, halfHeight }) {
    if (Math.abs(vx) + Math.abs(vy) < 0.1) return;
    for (let i = 0; i < this.count; i++) {
      if (Math.abs(this.x[i] - x) > halfWidth || Math.abs(this.y[i] - y) > halfHeight) continue;
      this.vx[i] += (vx - this.vx[i]) * WADE_DRAG;
      this.vy[i] += (vy - this.vy[i]) * WADE_DRAG;
    }
  }

  /** One fixed step. Call it once objects are where they will be drawn. */
  update(dt, objects) {
    const disturbed = this.#meet(objects) || this.#known !== this.count;
    this.#known = this.count;
    const { count, x, y, vx, vy, gravity } = this;
    this.beforeX.set(x.subarray(0, count));
    this.beforeY.set(y.subarray(0, count));
    // Water that has come to rest takes no work until something moves.
    this.#calm = disturbed || this.isMoving ? 0 : this.#calm + 1;
    if (this.#calm > REST) return;
    const h = dt / SUBSTEPS;
    for (let s = 1; s <= SUBSTEPS && count; s++) {
      for (let i = 0; i < count; i++) {
        this.#fromX[i] = x[i];
        this.#fromY[i] = y[i];
        vy[i] -= gravity * h;
        x[i] += vx[i] * h;
        y[i] += vy[i] * h;
      }
      this.#findPairs();
      for (let pass = 0; pass < PASSES; pass++) {
        this.#spreadOut();
        this.#keepOut(s, h);
      }
      for (let i = 0; i < count; i++) {
        vx[i] = (x[i] - this.#fromX[i]) / h;
        vy[i] = (y[i] - this.#fromY[i]) / h;
        const square = vx[i] * vx[i] + vy[i] * vy[i];
        if (square > FASTEST * FASTEST) {
          vx[i] *= FASTEST / Math.sqrt(square);
          vy[i] *= FASTEST / Math.sqrt(square);
        }
      }
    }
    for (const it of this.#shells.values()) it.from = it.to;
    this.#thicken();
    this.#weigh(dt);
    for (let i = this.count - 1; i >= 0; i--) if (!(y[i] > this.bottom)) this.remove(i);
  }

  /** Take in where objects are now. Returns true if any moved since drops last did. */
  #meet(objects) {
    const old = this.#shells;
    let moved = objects.length !== old.size;
    this.#shells = new Map();
    for (const { key, shape, outlines, pose, body, solid } of objects) {
      let it = old.get(key);
      const isNew = !it;
      it ??= { from: pose, pushes: [], felt: new Map() };
      if (!it.shell || it.shape !== shape) {
        const lines = outlines();
        it.shell = new Shell(lines, Boolean(solid));
        it.solid = solid ? lines.map(({ points }) => points) : null;
        it.shape = shape;
        moved = true;
      }
      it.to = pose;
      if (isNew) this.#makeRoom(it);
      const { from } = it;
      moved ||= Math.abs(pose.x - from.x) + Math.abs(pose.y - from.y) + Math.abs(pose.angle - from.angle) * it.shell.reach > NUDGE;
      it.body = body;
      it.sums = new Map();
      it.touching = 0;
      this.#shells.set(key, it);
    }
    return moved;
  }

  /** Something was drawn in the water. Move the drops under its lines aside, without a push. */
  #makeRoom({ shell, to }) {
    const { x, y } = this;
    const cos = Math.cos(to.angle);
    const sin = Math.sin(to.angle);
    for (let i = 0; i < this.count; i++) {
      const rx = x[i] - to.x;
      const ry = y[i] - to.y;
      const lx = rx * cos + ry * sin;
      const ly = ry * cos - rx * sin;
      if (!shell.keepOut(lx, ly, lx, ly, CLOSE)) continue;
      const nx = to.x + touch.x * cos - touch.y * sin;
      const ny = to.y + touch.x * sin + touch.y * cos;
      if (!this.isInGround(nx, ny)) [x[i], y[i]] = [nx, ny];
    }
  }

  /** List the drops that are near each other. */
  #findPairs() {
    const { count, x, y } = this;
    const heads = this.#heads.fill(-1);
    const next = this.#next;
    const cols = this.#cols;
    const rows = this.#rows;
    let { a, b } = this.#pairs;
    let pairs = 0;
    for (let i = 0; i < count; i++) {
      const cx = (cols[i] = Math.floor(x[i] / REACH));
      const cy = (rows[i] = Math.floor(y[i] / REACH));
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          for (let j = heads[slotOf(gx, gy)]; j >= 0; j = next[j]) {
            // Cells can share a slot. Only take a drop where it really is.
            if (cols[j] !== gx || rows[j] !== gy) continue;
            const dx = x[i] - x[j];
            const dy = y[i] - y[j];
            if (dx * dx + dy * dy >= REACH * REACH) continue;
            if (pairs === a.length) ({ a, b } = this.#growPairs());
            a[pairs] = i;
            b[pairs++] = j;
          }
        }
      }
      const own = slotOf(cx, cy);
      next[i] = heads[own];
      heads[own] = i;
    }
    this.#pairs.count = pairs;
  }

  #growPairs() {
    for (const side of ['a', 'b', 'nearX', 'nearY']) {
      const old = this.#pairs[side];
      const list = new old.constructor(old.length * 2);
      list.set(old);
      this.#pairs[side] = list;
    }
    return this.#pairs;
  }

  /** Move drops that are too close together apart, just far enough to make room. */
  #spreadOut() {
    const { count, x, y } = this;
    // Which way each pair points, longer the nearer they are.
    const { a, b, nearX, nearY, count: pairs } = this.#pairs;
    const press = this.#press;
    const moveX = this.#moveX.fill(0, 0, count);
    const moveY = this.#moveY.fill(0, 0, count);
    const full = SUMS.full.fill(1, 0, count);
    const sumX = SUMS.x.fill(0, 0, count);
    const sumY = SUMS.y.fill(0, 0, count);
    for (let p = 0; p < pairs; p++) {
      const i = a[p];
      const j = b[p];
      const dx = x[i] - x[j];
      const dy = y[i] - y[j];
      const d = Math.sqrt(dx * dx + dy * dy);
      const near = 1 - d / REACH;
      if (near <= 0 || d < 1e-9) {
        nearX[p] = nearY[p] = 0;
        continue;
      }
      const square = near * near;
      const gx = (nearX[p] = (dx * near) / d);
      const gy = (nearY[p] = (dy * near) / d);
      full[i] += square;
      full[j] += square;
      sumX[i] += gx;
      sumY[i] += gy;
      sumX[j] -= gx;
      sumY[j] -= gy;
    }
    // Moving a pair apart changes how full it is there by 2 * near / REACH / CALM per metre.
    const slope = 2 / REACH / CALM;
    for (let i = 0; i < count; i++) {
      let over = Math.min(MOST_OVER, full[i] / CALM - 1);
      if (over < 0) over = Math.max(over, -0.3) * COHESION;
      press[i] = over !== 0 ? over / (slope * (sumX[i] * sumX[i] + sumY[i] * sumY[i] + full[i] - 1 + SOFTNESS)) : 0;
    }
    for (let p = 0; p < pairs; p++) {
      const i = a[p];
      const j = b[p];
      const square = nearX[p] * nearX[p] + nearY[p] * nearY[p];
      let both = press[i] + press[j];
      // Along walls, where a drop has fewer neighbours, they would otherwise crowd and pile up.
      if (square > CROWDED * CROWDED) both += CROWD_PUSH * REACH * (1 - CROWDED / Math.sqrt(square));
      const mx = both * nearX[p];
      const my = both * nearY[p];
      moveX[i] += mx;
      moveY[i] += my;
      moveX[j] -= mx;
      moveY[j] -= my;
    }
    for (let i = 0; i < count; i++) {
      const d = Math.sqrt(moveX[i] * moveX[i] + moveY[i] * moveY[i]);
      const most = DROP * 0.4;
      const k = d > most ? most / d : 1;
      x[i] += moveX[i] * k;
      y[i] += moveY[i] * k;
    }
  }

  /** Keep drops out of the ground and every object, and note how hard they push on each. */
  #keepOut(s, h) {
    const { count, x, y } = this;
    const fromX = this.#fromX;
    const fromY = this.#fromY;
    for (const it of this.#shells.values()) {
      const { shell, from, to, sums } = it;
      const turn = Math.atan2(Math.sin(to.angle - from.angle), Math.cos(to.angle - from.angle));
      const at = (k) => ({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, angle: from.angle + turn * k });
      const was = at((s - 1) / SUBSTEPS);
      const is = at(s / SUBSTEPS);
      const [cos0, sin0, cos, sin] = [Math.cos(was.angle), Math.sin(was.angle), Math.cos(is.angle), Math.sin(is.angle)];
      const reach = shell.reach + 0.1;
      for (let i = 0; i < count; i++) {
        const rx = x[i] - is.x;
        const ry = y[i] - is.y;
        if (rx > reach || rx < -reach || ry > reach || ry < -reach) continue;
        const lx = rx * cos + ry * sin;
        const ly = ry * cos - rx * sin;
        const ox = fromX[i] - was.x;
        const oy = fromY[i] - was.y;
        const fx = ox * cos0 + oy * sin0;
        const fy = oy * cos0 - ox * sin0;
        if (!shell.keepOut(fx, fy, lx, ly, CLOSE)) continue;
        // Some of the sliding is lost.
        const px = touch.x + (fx - touch.x) * GRIP;
        const py = touch.y + (fy - touch.y) * GRIP;
        const nx = is.x + px * cos - py * sin;
        const ny = is.y + px * sin + py * cos;
        const jx = ((x[i] - nx) / h) * MASS;
        const jy = ((y[i] - ny) / h) * MASS;
        x[i] = nx;
        y[i] = ny;
        if (!it.body) continue;
        let sum = sums.get(touch.owner);
        if (!sum) sums.set(touch.owner, (sum = { jx: 0, jy: 0, turn: 0 }));
        sum.jx += jx;
        sum.jy += jy;
        sum.turn += (nx - is.x) * jy - (ny - is.y) * jx;
        it.touching++;
      }
    }
    // Drops in a hole can't push back the pool that filled it.
    for (const { x: at, side, low, top } of this.gates) {
      for (let i = 0; i < count; i++) {
        if (!((x[i] - at) * side < RADIUS && (fromX[i] - at) * side > 0 && y[i] < top && y[i] > low - DROP)) continue;
        x[i] = at + side * RADIUS;
        // In the corner between the two, the ground would throw it out on its other side.
        if (this.ground.touches(x[i], y[i], 0.01) || this.isInGround(x[i], y[i])) [x[i], y[i]] = [fromX[i], fromY[i]];
      }
    }
    // The ground comes last, because nothing may push water into it.
    for (let i = 0; i < count; i++) {
      if (!this.ground.keepOut(fromX[i], fromY[i], x[i], y[i], RADIUS)) continue;
      x[i] = touch.x + (fromX[i] - touch.x) * GRIP;
      y[i] = touch.y + (fromY[i] - touch.y) * GRIP;
    }
  }

  /** Neighbours drag each other along a little. */
  #thicken() {
    const { count, x, y, vx, vy } = this;
    const { a, b, count: pairs } = this.#pairs;
    for (let p = 0; p < pairs; p++) {
      const i = a[p];
      const j = b[p];
      const ex = x[i] - x[j];
      const ey = y[i] - y[j];
      const near = 1 - Math.sqrt(ex * ex + ey * ey) / REACH;
      if (near <= 0) continue;
      const k = THICKNESS * near;
      const dx = (vx[j] - vx[i]) * k;
      const dy = (vy[j] - vy[i]) * k;
      vx[i] += dx;
      vy[i] += dy;
      vx[j] -= dx;
      vy[j] -= dy;
    }
  }

  /**
   * Turn what drops did in this step into forces for the next one. Water that touches an object
   * moves along with it, so a light bowl can't be thrown about as if it were alone: a push only
   * takes hold as fast as the object could move the water that touches it. A steady push, such
   * as the weight of still water, comes through in full.
   */
  #weigh(dt) {
    for (const it of this.#shells.values()) {
      const { sums, felt, body } = it;
      if (!body) continue;
      const mass = body.mass();
      // As water calms down, look at a longer time, because the last look is kept while it rests.
      const share = mass / (mass + (CARRIED * MASS * it.touching) / SUBSTEPS / PASSES) / (1 + Math.max(0, this.#calm - 20) / 6);
      for (const owner of new Set([...sums.keys(), ...felt.keys()])) {
        const sum = sums.get(owner) ?? NOTHING;
        const now = felt.get(owner) ?? { owner, fx: 0, fy: 0, torque: 0 };
        now.fx += (sum.jx / dt - now.fx) * share;
        now.fy += (sum.jy / dt - now.fy) * share;
        now.torque += (sum.turn / dt - now.torque) * share;
        if (sum === NOTHING && Math.abs(now.fx) + Math.abs(now.fy) < 0.5) felt.delete(owner);
        else felt.set(owner, now);
      }
      it.pushes = [...felt.values()];
    }
  }
}

const slotOf = (col, row) => ((col * 73856093) ^ (row * 19349663)) & 4095;
const NOTHING = { jx: 0, jy: 0, turn: 0 };
const SUMS = Object.fromEntries(['full', 'x', 'y', 'squares'].map((name) => [name, new Float64Array(MOST_DROPS)]));
