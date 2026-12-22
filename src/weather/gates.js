import { DROP, DROP_AREA } from './paint.js';

const LOOK = 0.05; // metres between the heights that are tried for an opening
const LEAST = 0.12; // metres; water doesn't get through a smaller opening
const CELL = 0.15; // metres; the size of the grid that finds out how far a hole goes
const MOST_CELLS = 6000;
const WAIT = 6; // steps between two looks at how full a hole is
const FASTEST = 5; // metres per second
const PACKED = 1.12; // how full it can be behind an opening before no more water is pressed in
const REACH = 0.2; // metres
const SLACK = 4; // empty cells that don't count, because drops never lie quite evenly

/**
 * An opening between a pool and a hole beside or under it that the pool, which has one bed at
 * each place, can't run into itself. The water that goes through becomes drops, the same as
 * painted water, and drops that come back become part of the pool. None is made or lost.
 *
 * To the drops, the water of the pool is a wall. It lets them in for as long as there is room
 * lower than the surface of the pool, which also makes water rise in a shaft further on. When
 * the water in the hole stands higher than the pool, it runs back.
 */
export class Gate {
  #wait = 0;
  #level = NaN; // surface of the pool for which `cells` was worked out
  #room = false;
  #over = false;

  /** side is 1 if the hole is to the right of x, and -1 if it is to the left. */
  constructor(pool, x, side, low, high) {
    Object.assign(this, { pool, x, side, low, high });
    this.top = Math.min(high, pool.mean);
    this.cells = new Set(); // of the hole, as far as this pool can fill it
  }

  /** Let water through, one way or the other. Call it once in each step. */
  update(paint) {
    const { pool, side } = this;
    this.top = Math.min(this.high, pool.mean);
    if (!(this.top > this.low)) return;
    if (this.#wait-- <= 0) {
      this.#wait = WAIT;
      this.#look(paint);
    }
    const x = this.x + side * (DROP / 2);
    if (this.#room) {
      for (let y = this.low + DROP / 2; y < this.top; y += DROP) {
        const isFree = !paint.isTaken(x, y);
        if (!isFree && paint.fullnessAt(x, y) > PACKED) continue;
        if (!isFree && paint.isMoving && this.#wait % 3) continue;
        // A gap beside a loose object never looks full. Pressed in there, water would throw it out.
        if (!isFree && paint.isBeside(x, y, REACH)) continue;
        if (!paint.isOpen(x, y)) continue;
        const speed = isFree ? Math.min(FASTEST, Math.sqrt(2 * pool.gravity * (pool.mean - y))) : 0;
        if (paint.isFull || !takeDrop(pool, this.x - side * 0.3)) return;
        paint.add(x, y, side * speed, 0, POND);
      }
    } else if (this.#over) {
      const i = paint.nearest(x, (this.low + this.top) / 2, DROP * 2 + (this.top - this.low) / 2);
      if (i < 0) return;
      paint.remove(i);
      pool.pour(this.x - side * 0.3, DROP_AREA);
    }
  }

  /** Is there room in the hole below the surface of the pool, or water above it? */
  #look(paint) {
    const level = this.pool.mean;
    if (!(Math.abs(level - this.#level) < 0.03)) {
      this.#level = level;
      this.#explore(paint, level);
    }
    const wet = new Set();
    for (let i = 0; i < paint.count; i++) wet.add(keyAt(paint.x[i], paint.y[i]));
    const isWet = (key) => NEAR.some((step) => wet.has(key + step));
    let empty = 0;
    for (const key of this.cells) if (!isWet(key)) empty++;
    this.#room = empty > SLACK;
    this.#over = !this.#room && this.#reachOf(wet) > level + DROP * 1.5;
  }

  /** Find every place that water from here can get to without going over the surface. */
  #explore(paint, level) {
    this.cells = new Set();
    const queue = [];
    const visit = (key) => {
      if (this.cells.has(key) || this.cells.size >= MOST_CELLS) return;
      const [x, y] = placeOf(key);
      if (y > level - CELL / 2 || !paint.isFree(x, y) || this.pool.holds(x, y)) return;
      this.cells.add(key);
      queue.push(key);
    };
    for (let y = this.low + CELL / 2; y < this.top; y += CELL / 2) visit(keyAt(this.x + this.side * CELL, y));
    while (queue.length) {
      const key = queue.pop();
      for (const step of BESIDE) visit(key + step);
    }
  }

  /** How high the water stands that is joined to this opening. */
  #reachOf(wet) {
    const seen = new Set();
    const queue = [];
    let top = -Infinity;
    const visit = (key) => {
      if (!wet.has(key) || seen.has(key)) return;
      seen.add(key);
      queue.push(key);
      top = Math.max(top, placeOf(key)[1]);
    };
    for (let y = this.low; y < this.top; y += CELL / 2) for (const step of AROUND) visit(keyAt(this.x + this.side * CELL, y) + step);
    while (queue.length) {
      const key = queue.pop();
      for (const step of AROUND) visit(key + step);
    }
    return top;
  }

  /** True if this pool can fill the place at (x, y). */
  reaches(paint, x, y) {
    if (!this.cells.size) this.#explore(paint, this.pool.mean);
    const key = keyAt(x, y);
    return AROUND.some((step) => this.cells.has(key + step));
  }
}

/** The tint of drops that came out of a pool. They are drawn like the pool. */
export const POND = -1;

/** Every opening of a pool. isOpen(x, y) is true where there is no ground. */
export function gatesOf(pool, isOpen) {
  const gates = [];
  const look = (x, side, low, high) => {
    let from = null;
    for (let y = low + LOOK / 2; ; y += LOOK) {
      const open = y < high && isOpen(x + side * LOOK / 2, y);
      if (open) from ??= y - LOOK / 2;
      else if (from !== null) {
        if (y - LOOK / 2 - from >= LEAST) gates.push(new Gate(pool, x, side, from, y - LOOK / 2));
        from = null;
      }
      if (y >= high) return;
    }
  };
  const { floor, detail, level } = pool;
  const last = floor.length - 1;
  look(pool.x, -1, floor[0], level);
  for (let i = 1; i <= last; i++) {
    const [a, b] = [floor[i - 1], floor[i]];
    if (Math.abs(a - b) < LEAST) continue;
    look(pool.x + i * detail, a < b ? 1 : -1, Math.min(a, b), Math.min(level, Math.max(a, b)));
  }
  look(pool.right, 1, floor[last], level);
  return gates;
}

/** Take the water of one drop out of a pool. Returns false if there isn't that much. */
function takeDrop(pool, x) {
  const got = -pool.pour(x, -DROP_AREA);
  if (got > DROP_AREA * 0.999) return true;
  pool.pour(x, got);
  return false;
}

// A cell of the grid as one number.
const ROW = 1 << 16;
const keyAt = (x, y) => Math.floor(y / CELL) * ROW + Math.floor(x / CELL);
const placeOf = (key) => {
  const row = Math.floor((key + ROW / 2) / ROW);
  return [(key - row * ROW + 0.5) * CELL, (row + 0.5) * CELL];
};
const BESIDE = [1, -1, ROW, -ROW];
const NEAR = [0, ...BESIDE];
const AROUND = [...NEAR, ROW + 1, ROW - 1, 1 - ROW, -1 - ROW];
