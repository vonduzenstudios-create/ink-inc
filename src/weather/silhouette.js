import { containsPoint, dist, distToSegment, resample } from '../ink/geometry.js';

export const CELL = 0.08; // metres; finer than the thinnest brush, so every line is watertight
const FACET = 0.25; // metres between the places where water and air push on an outline
const RETILT = 0.035; // radians of turning before the hollows are worked out again
const LEANING = 0.7; // metres that the room above a hollow can be wider than its opening
const MIN_HOLLOW = 14; // cells; smaller ones are only the jagged edge of a slanted line

const OPEN = 0; // water and air get in from any side
const WALL = 1; // ink
const SEALED = 2; // closed off from the outside

/**
 * What water and air can feel of one object, in the object's own frame.
 *
 * The object is laid out on a fine grid. Space that can't be reached from outside is sealed
 * and always full of air. Space that is open at the top is a hollow: it stays dry until water
 * comes over its lowest edge, and then holds that water until it is tipped out. Which spaces
 * are hollows depends on how the object is turned, so a cup empties when it is tipped over.
 * Nothing here knows what a boat or a cup is. It works for any lines, in any number.
 */
export class Silhouette {
  /** Pieces of outline to push on: { x, y, nx, ny, length, closed, owner, half }. Normals of closed ones point out. */
  facets = [];
  /**
   * Spaces that can hold water now: { cells, heights, spill, lip, water, pouring }. cells run from
   * low to high. pouring is how fast water comes in over the lip, in square metres per second.
   */
  hollows = [];
  angle = NaN;

  /**
   * @param outlines [{ points, closed, width, owners }], where owners lists, for each piece
   * between two points, which part of a bending object it belongs to
   * @param solid true if the outlines go around something solid, whatever their width
   */
  constructor(outlines, solid = false) {
    const all = outlines.flatMap(({ points }) => points);
    const pad = Math.max(...outlines.map(({ width }) => width / 2)) + CELL * 2;
    this.left = Math.min(...all.map((p) => p.x)) - pad;
    this.bottom = Math.min(...all.map((p) => p.y)) - pad;
    this.cols = Math.ceil((Math.max(...all.map((p) => p.x)) + pad - this.left) / CELL);
    this.rows = Math.ceil((Math.max(...all.map((p) => p.y)) + pad - this.bottom) / CELL);
    const count = this.cols * this.rows;
    this.kind = new Uint8Array(count);
    this.owner = new Int32Array(count).fill(-1);
    this.hollowOf = new Int16Array(count).fill(-1);
    this.aboveOf = new Int16Array(count); // number of the hollow that a cell is above, from 1
    for (const outline of outlines) {
      if (solid) this.#fillIn(outline);
      else this.#drawWalls(outline);
    }
    this.#spreadOwners();
    this.#seal();
    this.solid = []; // cells that never let water in
    for (let c = 0; c < count; c++) if (this.kind[c] !== OPEN) this.solid.push(c);
    for (const outline of outlines) this.#addFacets(outline);
    this.reach = Math.max(...all.map((p) => Math.hypot(p.x, p.y))) + pad;
  }

  xOf(cell) {
    return this.left + ((cell % this.cols) + 0.5) * CELL;
  }

  yOf(cell) {
    return this.bottom + (Math.floor(cell / this.cols) + 0.5) * CELL;
  }

  cellAt(x, y) {
    const col = Math.floor((x - this.left) / CELL);
    const row = Math.floor((y - this.bottom) / CELL);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -1 : row * this.cols + col;
  }

  /** Square metres of water inside. */
  get water() {
    return this.hollows.reduce((sum, { water }) => sum + water, 0);
  }

  /** Height of the water in a hollow, measured upright from the object's origin. */
  levelIn({ heights, water }) {
    if (water <= 0) return -Infinity;
    const full = water / CELL ** 2;
    const i = Math.min(heights.length - 1, Math.floor(full));
    return heights[i] + CELL * (Math.min(1, full - i) - 0.5) * 0.5;
  }

  /** True if a point is somewhere that water hasn't got into, though it may lie below the surface outside. */
  isDry(x, y) {
    const cell = this.cellAt(x, y);
    if (cell < 0) return false;
    if (this.kind[cell] !== OPEN) return true;
    const hollow = this.hollows[this.hollowOf[cell]];
    return Boolean(hollow) && x * this.sin + y * this.cos > this.levelIn(hollow);
  }

  /** True if a point is right above a hollow that isn't full yet. Water there would fall in. */
  isAbove(x, y) {
    const across = x * this.cos - y * this.sin;
    const height = x * this.sin + y * this.cos;
    const over = this.aboveOf[Math.max(0, this.cellAt(x, y))] - 1;
    if (over >= 0) return !isFull(this.hollows[over]);
    return this.hollows.some((hollow) => height > hollow.spill - CELL && across > hollow.from && across < hollow.to && !isFull(hollow));
  }

  /** The area, centre and inertia of the water inside, in the object's frame. Null if there is none. */
  cargo() {
    let area = 0;
    let sx = 0;
    let sy = 0;
    let squares = 0;
    for (const { cells, water } of this.hollows) {
      let left = water;
      for (const cell of cells) {
        if (left <= 0) break;
        const a = Math.min(left, CELL ** 2);
        const x = this.xOf(cell);
        const y = this.yOf(cell);
        left -= a;
        area += a;
        sx += a * x;
        sy += a * y;
        squares += a * (x * x + y * y);
      }
    }
    if (area < 1e-6) return null;
    const centre = { x: sx / area, y: sy / area };
    return { area, centre, inertia: Math.max(0, squares - area * (centre.x ** 2 + centre.y ** 2)) };
  }

  /**
   * Work out the hollows for a new tilt, if it has changed enough to matter. Water stays where
   * it was if that place can still hold it. Returns the square metres that ran out.
   */
  tilt(angle) {
    const turned = angle - this.angle;
    if (Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) < RETILT) return 0;
    this.angle = angle;
    this.sin = Math.sin(angle);
    this.cos = Math.cos(angle);
    const before = this.hollows;
    this.#findHollows();
    this.revision = (this.revision ?? 0) + 1;

    return this.#catch(before, (cell) => cell);
  }

  /** Take over the water of the shape this was before it bent. Returns what ran out. */
  replace(old) {
    this.tilt(old.angle);
    return this.#catch(old.hollows, (cell) => this.cellAt(old.xOf(cell), old.yOf(cell)));
  }

  #catch(before, cellNow) {
    let spilled = 0;
    for (const { cells, water } of before) {
      let left = water;
      for (const cell of cells) {
        if (left <= 0) break;
        const share = Math.min(left, CELL ** 2);
        left -= share;
        const hollow = this.hollows[this.hollowOf[cellNow(cell)]];
        if (hollow) hollow.water += share;
        else spilled += share;
      }
    }
    for (const hollow of this.hollows) {
      const extra = Math.max(0, hollow.water - hollow.capacity);
      hollow.water -= extra;
      spilled += extra;
    }
    return spilled;
  }

  /** Returns a function that tilts it like it is now, with the same water in it. */
  save() {
    const { angle } = this;
    const waters = this.hollows.map(({ water }) => water);
    return () => {
      if (Number.isNaN(angle)) return;
      this.hollows = [];
      this.angle = NaN;
      this.tilt(angle);
      this.hollows.forEach((hollow, i) => (hollow.water = waters[i] ?? 0));
    };
  }

  /** Whether each side of a facet lies open to the outside: [front, back]. */
  sidesOf({ front, back }) {
    const open = (cell) => cell < 0 || (this.kind[cell] === OPEN && this.hollowOf[cell] < 0);
    return [open(front), open(back)];
  }

  #fillIn({ points }) {
    for (let cell = 0; cell < this.kind.length; cell++) {
      if (!containsPoint(points, { x: this.xOf(cell), y: this.yOf(cell) })) continue;
      this.kind[cell] = WALL;
      this.owner[cell] = 0;
    }
  }

  #drawWalls({ points, closed, width, owners }) {
    const r = width / 2;
    const n = points.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = points[i];
      const b = points[(i + 1) % n];
      const [c0, c1] = [a.x, b.x].sort((p, q) => p - q).map((x) => Math.floor((x - this.left) / CELL));
      const [r0, r1] = [a.y, b.y].sort((p, q) => p - q).map((y) => Math.floor((y - this.bottom) / CELL));
      const more = Math.ceil(r / CELL) + 1;
      for (let row = Math.max(0, r0 - more); row <= Math.min(this.rows - 1, r1 + more); row++) {
        for (let col = Math.max(0, c0 - more); col <= Math.min(this.cols - 1, c1 + more); col++) {
          const cell = row * this.cols + col;
          if (this.kind[cell] === WALL) continue;
          if (distToSegment({ x: this.xOf(cell), y: this.yOf(cell) }, a, b) > r) continue;
          this.kind[cell] = WALL;
          this.owner[cell] = owners?.[i] ?? 0;
        }
      }
    }
  }

  /** Some cells, along with the ink right around them. */
  withRim(cells) {
    const all = new Set(cells);
    for (const cell of cells) this.#neighbours(cell, (next) => this.kind[next] === WALL && all.add(next));
    return [...all];
  }

  /** True if a cell is closed off from the outside. */
  isSealed(cell) {
    return this.kind[cell] === SEALED;
  }

  #neighbours(cell, visit) {
    const col = cell % this.cols;
    if (col > 0) visit(cell - 1);
    if (col < this.cols - 1) visit(cell + 1);
    if (cell >= this.cols) visit(cell - this.cols);
    if (cell < this.kind.length - this.cols) visit(cell + this.cols);
  }

  /** Give every space the number of the ink nearest to it, which passes on the water's push. */
  #spreadOwners() {
    const queue = [];
    this.owner.forEach((o, cell) => o >= 0 && queue.push(cell));
    for (const cell of queue) {
      this.#neighbours(cell, (next) => {
        if (this.owner[next] >= 0) return;
        this.owner[next] = this.owner[cell];
        queue.push(next);
      });
    }
  }

  #seal() {
    const seen = new Uint8Array(this.kind.length);
    seen[0] = 1; // a corner, which the padding keeps clear
    const queue = [0];
    for (const cell of queue) {
      this.#neighbours(cell, (next) => {
        if (seen[next] || this.kind[next] === WALL) return;
        seen[next] = 1;
        queue.push(next);
      });
    }
    for (let c = 0; c < seen.length; c++) if (!seen[c] && this.kind[c] === OPEN) this.kind[c] = SEALED;
  }

  #addFacets({ points, closed, width }) {
    const even = resample(points, FACET, closed);
    const half = width / 2;
    const n = even.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = even[i];
      const b = even[(i + 1) % n];
      const length = dist(a, b);
      if (length < 1e-3) continue;
      const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      const [nx, ny] = [(b.y - a.y) / length, (a.x - b.x) / length];
      const out = half + CELL;
      this.facets.push({
        x, y, nx, ny, length, half,
        front: this.cellAt(x + nx * out, y + ny * out),
        back: this.cellAt(x - nx * out, y - ny * out),
        owner: Math.max(0, this.owner[this.cellAt(x, y)]),
        wet: null,
      });
    }
  }

  /**
   * Rain falling on the grid from every side would run off, except where it is trapped. This is
   * the priority flood used for finding lakes in maps of land: starting from the edges, always
   * go on from the lowest place reached so far, and remember the highest step on the way.
   */
  #findHollows() {
    const { cols, rows, kind, sin, cos } = this;
    const count = cols * rows;
    const height = new Float32Array(count);
    let low = Infinity;
    let high = -Infinity;
    for (let c = 0; c < count; c++) {
      height[c] = this.xOf(c) * sin + this.yOf(c) * cos;
      low = Math.min(low, height[c]);
      high = Math.max(high, height[c]);
    }
    const step = CELL / 4;
    const bins = Array.from({ length: Math.ceil((high - low) / step) + 2 }, () => []);
    const spill = new Float32Array(count).fill(NaN);
    const lips = new Int32Array(count);
    const reach = (cell, level, lip) => {
      spill[cell] = Math.max(level, height[cell]);
      // Past the edge the way goes on level, so only a real step up is a new edge.
      lips[cell] = height[cell] > height[lip] + CELL / 2 ? cell : lip;
      bins[Math.floor((spill[cell] - low) / step)].push(cell);
    };
    for (let c = 0; c < count; c++) {
      const col = c % cols;
      if (col === 0 || col === cols - 1 || c < cols || c >= count - cols) reach(c, -Infinity, c);
    }
    for (const bin of bins) {
      // Cells can be added to this bin while it is being emptied.
      for (let i = 0; i < bin.length; i++) {
        const cell = bin[i];
        this.#neighbours(cell, (next) => {
          if (kind[next] === OPEN && Number.isNaN(spill[next])) reach(next, spill[cell], lips[cell]);
        });
      }
    }

    this.hollowOf.fill(-1);
    this.aboveOf.fill(0);
    this.hollows = [];
    const held = (c) => kind[c] === OPEN && spill[c] - height[c] > CELL * 0.6;
    const seen = new Uint8Array(count);
    for (let c = 0; c < count; c++) {
      if (seen[c] || !held(c)) continue;
      seen[c] = 1;
      const cells = [c];
      for (const cell of cells) {
        this.#neighbours(cell, (next) => {
          if (seen[next] || !held(next) || Math.abs(spill[next] - spill[cell]) > CELL) return;
          seen[next] = 1;
          cells.push(next);
        });
      }
      if (cells.length < MIN_HOLLOW) continue;
      for (const cell of cells) this.hollowOf[cell] = this.hollows.length;
      cells.sort((a, b) => height[a] - height[b]);
      this.hollows.push({
        cells,
        heights: cells.map((cell) => height[cell]),
        spill: spill[c],
        lip: { x: this.xOf(lips[c]), y: this.yOf(lips[c]) },
        capacity: cells.length * CELL ** 2,
        water: 0,
        pouring: 0,
      });
    }
    this.hollows.forEach((hollow, i) => this.#findMouth(hollow, i, height));
  }

  /**
   * Find the opening at the top of a hollow, from `from` to `to` across, and the cells above it.
   * A wall that leans away, such as a mast, leaves more room above than the opening is wide.
   */
  #findMouth(hollow, i, height) {
    const across = (cell) => this.xOf(cell) * this.cos - this.yOf(cell) * this.sin;
    const top = hollow.cells.filter((cell) => height[cell] > hollow.spill - CELL * 1.5);
    const places = top.map(across);
    hollow.from = Math.min(...places) - CELL / 2;
    hollow.to = Math.max(...places) + CELL / 2;
    const lip = hollow.lip.x * this.cos - hollow.lip.y * this.sin;
    const isRight = (hollow.isRight = lip > (hollow.from + hollow.to) / 2);
    const low = isRight ? hollow.from - LEANING : hollow.from;
    const high = isRight ? hollow.to : hollow.to + LEANING;
    const queue = [...top];
    hollow.above = [];
    for (const cell of queue) {
      this.#neighbours(cell, (next) => {
        if (this.kind[next] !== OPEN || this.aboveOf[next] || this.hollowOf[next] >= 0) return;
        const x = across(next);
        if (height[next] < hollow.spill - CELL || x < low || x > high) return;
        this.aboveOf[next] = i + 1;
        hollow.above.push(next);
        queue.push(next);
      });
    }
  }
}

/** Water can stand over a hollow only once that is full. */
export const isFull = ({ water, capacity }) => water > capacity * 0.97;
