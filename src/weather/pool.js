const STEP = 0.2; // metres between columns
const DETAIL = 0.05; // metres between the places where the shape of the ground is measured
const SUBSTEPS = 2;
const FULL_SUBSTEPS = 6; // while water presses against a ceiling, where it answers much faster
const DEEPEST = 4; // waves in deeper water go no faster than this deep, which keeps the steps stable
const FRICTION = 0.3; // share of the flow lost per second
const TUNNEL_FRICTION = 1.5; // the same under a ceiling, so that water in a tunnel soon stops swinging
const FASTEST = 6; // metres per second
const SMOOTHING = 0.03; // evens out ripples too short to draw
const SEEP = 0.25; // share of the width that water still gets through beside something in the way
const STEEPEST = 0.35; // slope of a wave that floating things still feel; steeper ones break
export const FILM = 0.02; // metres; a thinner layer of water counts as dry
const UNDER = 0.1; // metres into the ground that still count as in the pool, because things sink in a little
const LEAST = 0.08; // metres; water doesn't get into lower spaces
const GIVE = 0.008; // how much water a space takes that is already full, for each metre of its height
const MOST_PRESSURE = 15; // metres of water over a ceiling. Water at the bottom of a deeper shaft never comes back out
const HEADROOM = 0.5; // metres of air under a ceiling for the steady stream to run there too
const FALL = 0.3; // metres; water that comes down further over an edge falls instead of sloping down
const BASIN = 0.5; // metres; water that differs more in height from one column to the next isn't one surface
const NEARBY = 20; // columns to each side that count for how high the water stands somewhere on a tipped page
const SWELL = [ // waves that wind raises: length in metres, and how much of the push they take
  { length: 5.3, share: 0.5, phase: 0 },
  { length: 3.1, share: 0.32, phase: 2 },
  { length: 1.9, share: 0.18, phase: 4.4 },
];
const SWELL_PUSH = 0.03;

export const WATER_DENSITY = 38; // kg per square metre; the pen's ink is 42, so it sinks on its own

/**
 * The water of a level, as cells that flow into each other (the shallow water equations). No
 * water is ever made or lost, so filling a bucket lowers the pool a little, and pushing
 * something under raises it. Waves, wakes and sloshing all come from that.
 *
 * Every open space between ground is a cell of its own, in columns side by side. Out in the open
 * there is one in each column, from the bed up to the sky. Where there is a tunnel under a bank,
 * there is one more. A cell that is full to its ceiling passes on pressure, so water rises in a
 * shaft on the other side. That makes it one body of water wherever the ground is open.
 */
export class Pool {
  /**
   * @param specs [{ x, y, w, current, full }], where there is water at first: from the left end x to
   * x + w, with the calm surface at y. current is the speed of a steady stream in metres per second.
   * With `full: true` the rooms under it are full as well, as in a wreck. Usually they are dry, and water runs into them.
   * @param solids the level's ground
   * @param bounds of the page, if water should be able to get out of its place
   */
  constructor(specs, solids, gravity = 20, bounds = {}) {
    this.specs = specs.map(({ x, y, w, current = 0, full = false }) => ({ x, y, right: x + w, current, full }));
    this.level = Math.max(...specs.map(({ y }) => y));
    this.gravity = gravity;
    const [{ x, w }] = specs;
    this.step = w / Math.round(w / STEP);
    const ends = solids.flatMap(({ points }) => points.map((p) => p.x));
    const left = Math.min(...specs.map((s) => s.x), Math.max(bounds.left ?? -Infinity, Math.min(...ends)));
    const right = Math.max(...this.specs.map((s) => s.right), Math.min(bounds.right ?? Infinity, Math.max(...ends)));
    this.x = x - Math.ceil((x - left) / this.step - 1e-6) * this.step;
    this.count = Math.ceil((right - this.x) / this.step - 1e-6); // of columns
    this.fine = Math.round(this.step / DETAIL); // samples in each column
    this.detail = this.step / this.fine;
    this.bottom = (bounds.bottom ?? -20) - 2;
    this.wind = new Float64Array(this.count); // wind speed just above the surface, set from outside
    /** Speed of the steady stream in each column. */
    this.stream = Float64Array.from({ length: this.count }, (_, i) => this.#specAt(this.columnX(i))?.current ?? 0);
    this.#dig(solids);
    this.reset();
  }

  /** The ground has another shape now. The water stays as much as it was, and runs into any hole. */
  setGround(solids) {
    const { cells, surface, flow, faces, depth, filled } = this;
    const flows = new Map(faces.map(({ a, b }, i) => [`${cells[a].column} ${middleOf(cells[a], cells[b])}`, flow[i]]));
    this.#dig(solids);
    // Water ends up in the space that is now where it was.
    cells.forEach((old, i) => {
      if (!depth[i]) return;
      const c = this.#nearest(old.column, old.floor + Math.min(depth[i], old.ceiling - old.floor) / 2);
      if (c < 0) return;
      this.depth[c] += depth[i];
      this.filled[c] = Math.max(this.filled[c], filled[i]);
      this.calm[c] = Math.max(this.calm[c], surface[i]);
    });
    this.faces.forEach(({ a, b }, i) => (this.flow[i] = flows.get(`${this.cells[a].column} ${middleOf(this.cells[a], this.cells[b])}`) ?? 0));
    this.#measure();
    this.before.set(this.surface);
  }

  /** Find the open spaces in the ground, and where water can go from one to the next. */
  #dig(solids) {
    const { count, fine } = this;
    const samples = Array.from({ length: count * fine }, (_, k) => openAt(this.x + (k + 0.5) * this.detail, solids, this.bottom));
    /**
     * { column, floor, ceiling, left, right, forks }, by column and then from low to high. left and right are
     * the faces to the widest space there, and forks is true if there are more on a side.
     */
    this.cells = [];
    this.firsts = new Int32Array(count + 1); // number of the first cell in each column
    for (let i = 0; i < count; i++) {
      this.firsts[i] = this.cells.length;
      for (const { floor, ceiling } of openAt(this.columnX(i), solids, this.bottom)) this.cells.push({ column: i, floor, ceiling, left: -1, right: -1, forks: false });
    }
    this.firsts[count] = this.cells.length;
    /** { a, b, sill, top }: an opening from cell a to cell b on its right, from its edge to its ceiling. */
    this.faces = [];
    for (let i = 1; i < count; i++) {
      const between = samples.slice(i * fine - (fine >> 1), i * fine + (fine >> 1));
      for (let a = this.firsts[i - 1]; a < this.firsts[i]; a++) {
        for (let b = this.firsts[i]; b < this.firsts[i + 1]; b++) {
          const face = openingBetween(this.cells[a], this.cells[b], between);
          if (face) this.faces.push({ a, b, ...face });
        }
      }
    }
    const wider = (f, g) => g < 0 || heightOf(this.faces[f]) > heightOf(this.faces[g]) || (heightOf(this.faces[f]) === heightOf(this.faces[g]) && f > g);
    this.faces.forEach(({ a, b }, f) => {
      if (this.cells[a].right >= 0) this.cells[a].forks = true;
      if (this.cells[b].left >= 0) this.cells[b].forks = true;
      if (wider(f, this.cells[a].right)) this.cells[a].right = f;
      if (wider(f, this.cells[b].left)) this.cells[b].left = f;
    });
    /** The same spaces measured more finely: for each sample, [{ floor, ceiling, cell }]. */
    this.samples = samples.map((spans, k) => {
      const i = Math.floor(k / fine);
      const beside = k % fine < fine / 2 ? i - 1 : i + 1;
      return spans.flatMap((span) => {
        let cell = this.#widest(i, span);
        if (cell < 0) cell = this.#widest(beside, span);
        return cell < 0 ? [] : [{ ...span, cell }];
      });
    });
    this.links = null;
    const make = (n = this.cells.length) => new Float64Array(n);
    this.depth = make(); // of the water itself
    this.taken = make(); // height that objects take up in each cell, set from outside
    this.filled = make(); // the same, smoothed
    this.surface = make(); // how high the water stands, or would without a ceiling
    this.before = make(); // the surface one step earlier, for drawing in between
    /** Height of the surface without its waves, or -Infinity where there is no water near. */
    this.calm = make().fill(-Infinity);
    this.flow = make(this.faces.length); // to the right through each face
    this.wasFlow = make(this.faces.length);
    this.out = make();
  }

  #widest(column, { floor, ceiling }) {
    let best = -1;
    let most = 0;
    if (column < 0 || column >= this.count) return best;
    for (let c = this.firsts[column]; c < this.firsts[column + 1]; c++) {
      const both = Math.min(ceiling, this.cells[c].ceiling, 1e6) - Math.max(floor, this.cells[c].floor);
      if (both > most) [best, most] = [c, both];
    }
    return best;
  }

  /** The cell in a column that is at a height, or else the nearest one, or -1. */
  #nearest(column, y) {
    let best = -1;
    let least = Infinity;
    if (column < 0 || column >= this.count) return best;
    for (let c = this.firsts[column]; c < this.firsts[column + 1]; c++) {
      const { floor, ceiling } = this.cells[c];
      const off = Math.max(floor - y, y - ceiling, 0);
      if (off < least) [best, least] = [c, off];
    }
    return best;
  }

  #specAt(x) {
    return this.specs.find((spec) => x > spec.x && x < spec.right);
  }

  /** The space that a place is in: { floor, ceiling, cell }, or undefined in the ground. */
  spaceAt(x, y) {
    const spans = this.samples[Math.floor((x - this.x) / this.detail)];
    if (!spans) return undefined;
    return spans.find((span) => y > span.floor && y < span.ceiling) ?? spans.find((span) => y > span.floor - UNDER && y < span.ceiling + UNDER);
  }

  /** True if a place is where water can be. Its water can be lower or higher. */
  holds(x, y) {
    return this.spaceAt(x, y) !== undefined;
  }

  /** Height of the ground under x, in the space at y or else out in the open. */
  floorAt(x, y = Infinity) {
    const spans = this.samples[Math.floor((x - this.x) / this.detail)];
    return (y === Infinity ? spans?.at(-1) : this.spaceAt(x, y))?.floor ?? -Infinity;
  }

  /** True if there was water here at the start. */
  isPond(x, y) {
    const spec = this.#specAt(x);
    return Boolean(spec) && y < spec.y;
  }

  columnX(i) {
    return this.x + (i + 0.5) * this.step;
  }

  get right() {
    return this.x + this.count * this.step;
  }

  /** Square metres of water. */
  get volume() {
    return this.depth.reduce((a, b) => a + b, 0) * this.step;
  }

  /** Height of the highest wave. */
  get highest() {
    return this.surface.reduce((top, y, c) => (this.depth[c] >= FILM ? Math.max(top, y) : top), -Infinity);
  }

  /**
   * The page is tipped by some radians, right side down. All of the water then runs to that side,
   * until its surface is level again in the room, which is a slope on the page.
   */
  lean(angle) {
    if (angle) this.hasLeant = true;
    this.pullDown = this.gravity * Math.cos(angle);
    this.pullAside = this.gravity * Math.sin(angle);
    this.slope = Math.tan(angle); // of water at rest
  }

  reset() {
    this.clock = 0;
    this.lean(0);
    this.hasLeant = false;
    for (const list of [this.taken, this.filled, this.flow, this.wind, this.depth]) list.fill(0);
    this.calm.fill(-Infinity);
    for (const cell of this.#seeds()) {
      const { floor, ceiling, column } = this.cells[cell];
      this.depth[cell] = Math.min(ceiling, this.#specAt(this.columnX(column)).y) - floor;
    }
    this.#measure();
    // A hole dug since the start holds no extra water.
    this.whole ??= this.volume;
    this.setVolume(this.whole);
    this.before.set(this.surface);
  }

  /** The cells that have water from the start. */
  #seeds() {
    const seeds = [];
    for (let i = 0; i < this.count; i++) {
      const spec = this.#specAt(this.columnX(i));
      if (!spec) continue;
      // Usually the space out in the open, but there can be something over the pond.
      let c = this.firsts[i + 1] - 1;
      while (c >= this.firsts[i] && this.cells[c].floor >= spec.y) c--;
      if (c >= this.firsts[i]) seeds.push(c);
      if (spec.full) while (--c >= this.firsts[i]) seeds.push(c);
    }
    return seeds;
  }

  /** How high the water stands at x, in the space at y. -Infinity where there is none. alpha blends the last two steps. */
  surfaceAt(x, y = Infinity, alpha = 1) {
    const spans = this.samples[Math.floor((x - this.x) / this.detail)];
    const space = y === Infinity ? spans?.at(-1) : this.spaceAt(x, y);
    return space ? this.surfaceIn(space.cell, x, alpha) : -Infinity;
  }

  /**
   * How deep the water is at x, in the space at y. Ask this before surfaceAt to know if there is any:
   * the surface of a dry place is its ground, which bends up to the top of a wall beside it.
   */
  depthAt(x, y) {
    const space = this.spaceAt(x, y);
    return space ? this.depth[space.cell] : 0;
  }

  /** The same for a cell, as seen from x. */
  surfaceIn(cell, x, alpha = 1) {
    const { column } = this.cells[cell];
    const off = (x - this.columnX(column)) / this.step;
    const own = mix(this.before[cell], this.surface[cell], alpha);
    const other = this.#beside(cell, Math.sign(off));
    return other < 0 ? own : mix(own, mix(this.before[other], this.surface[other], alpha), Math.min(1, Math.abs(off)));
  }

  /** The cell on one side whose surface goes on from this one's, or -1. */
  #beside(cell, side) {
    const face = this.faces[side < 0 ? this.cells[cell].left : this.cells[cell].right];
    if (!face || !side) return -1;
    const other = side < 0 ? face.a : face.b;
    const [low, high] = this.surface[cell] < this.surface[other] ? [cell, other] : [other, cell];
    if (this.surface[low] < face.sill - FALL && this.depth[high] > 0) return -1;
    // Dry ground at the foot of a wall isn't a surface.
    if (this.surface[high] - this.surface[low] > FALL && this.depth[high] <= 0) return -1;
    return other;
  }

  /** How steeply the surface rises to the right. Floating things slide down it. */
  slopeAt(x, y) {
    const cell = this.spaceAt(x, y)?.cell;
    if (cell === undefined || this.surface[cell] > this.cells[cell].ceiling) return this.slope;
    const a = this.surfaceIn(cell, x - this.step);
    const b = this.surfaceIn(cell, x + this.step);
    // surfaceIn looks no further than the next column, so that is less than two steps away from a column's middle.
    const off = (x - this.columnX(this.cells[cell].column)) / this.step;
    const seen = (Math.min(1, off + 1) - Math.max(-1, off - 1)) / 2;
    return this.slope + Math.min(STEEPEST, Math.max(-STEEPEST, (b - a) / (2 * this.step) - this.slope * seen));
  }

  /** Speed of the water to the right. */
  speedAt(x, y) {
    const cell = this.spaceAt(x, y)?.cell;
    if (cell === undefined) return 0;
    const { column, ceiling, left, right } = this.cells[cell];
    const deep = Math.max(0.3, this.depth[cell] + this.filled[cell]);
    const flow = ((left < 0 ? 0 : this.flow[left]) + (right < 0 ? 0 : this.flow[right])) / 2;
    return (ceiling > this.level + HEADROOM ? this.stream[column] : 0) + Math.min(FASTEST, Math.max(-FASTEST, flow / deep));
  }

  /** Height of the surface without waves in the space at (x, y), or -Infinity if there is no water. */
  calmAt(x, y) {
    const space = this.spaceAt(x, y);
    return space ? this.calm[space.cell] : -Infinity;
  }

  /** An object takes up this much room, in square metres, around (x, y). */
  displace(x, y, area) {
    const at = (x - this.x) / this.step - 0.5;
    const i = Math.floor(at);
    const t = at - i;
    const near = (column) => {
      const c = this.#nearest(column, y);
      return c >= 0 && y > this.cells[c].floor - STEP * 2 && y < this.cells[c].ceiling + STEP * 2 ? c : -1;
    };
    const [a, b] = [near(i), near(i + 1)];
    if (a >= 0) this.taken[a] += (area * (b < 0 ? 1 : 1 - t)) / this.step;
    if (b >= 0) this.taken[b] += (area * (a < 0 ? 1 : t)) / this.step;
  }

  /** Pour in water at (x, y), or take some out with a negative area. Returns how much it was. */
  pour(x, y, area) {
    const middle = this.spaceAt(x, y)?.cell ?? this.#under(x, y);
    if (middle < 0) return 0;
    const around = [middle];
    for (const side of ['left', 'right']) {
      let cell = middle;
      for (let k = 0; k < 2 && this.cells[cell][side] >= 0; k++) {
        const face = this.faces[this.cells[cell][side]];
        cell = side === 'left' ? face.a : face.b;
        around.push(cell);
      }
    }
    let moved = 0;
    for (const c of around) {
      const change = Math.max(-this.depth[c], area / around.length / this.step);
      this.depth[c] += change;
      moved += change * this.step;
    }
    return moved;
  }

  /** The highest space under a place, or -1. */
  #under(x, y) {
    const column = Math.floor((x - this.x) / this.step);
    if (column < 0 || column >= this.count) return -1;
    for (let c = this.firsts[column + 1] - 1; c >= this.firsts[column]; c--) if (this.cells[c].floor < y) return c;
    return -1;
  }

  /** Raise or lower the surface everywhere, until there is this much water. */
  setVolume(area) {
    const isOpen = (c) => this.depth[c] > FILM && this.surface[c] < this.cells[c].ceiling;
    for (let pass = 0; pass < 4; pass++) {
      const wet = this.depth.reduce((n, _, c) => n + isOpen(c), 0);
      if (!wet) break;
      const change = (area - this.volume) / this.step / wet;
      this.depth.forEach((depth, c) => isOpen(c) && (this.depth[c] = Math.max(0, depth + change)));
    }
    this.#measure();
  }

  /** Push the surface down here and up beside it, as something fast going in does. */
  splash(x, y, speed, width = 0.6) {
    const middle = this.spaceAt(x, y)?.cell;
    if (middle === undefined || this.depth[middle] < FILM) return;
    const reach = Math.max(2, Math.round(width / this.step));
    for (const side of ['left', 'right']) {
      let cell = middle;
      for (let k = 1; k <= reach && this.cells[cell][side] >= 0; k++) {
        const f = this.cells[cell][side];
        this.flow[f] += (side === 'left' ? -1 : 1) * (1 - k / (reach + 1)) * speed * 0.12;
        cell = side === 'left' ? this.faces[f].a : this.faces[f].b;
      }
    }
  }

  /**
   * Let the water lie flat around what is in it, and in every hole that it can get to, as if it
   * had been there for long. Objects must have taken their room. Ponds at different heights each keep their own water.
   */
  makeRoom() {
    const ponds = new Map(); // by the height that their surface had at first
    let rest = this.volume;
    for (const c of this.#seeds()) {
      const height = this.#specAt(this.columnX(this.cells[c].column)).y;
      const pond = ponds.get(height) ?? { from: [], area: 0 };
      pond.from.push(c);
      pond.area += this.depth[c] * this.step;
      rest -= this.depth[c] * this.step;
      ponds.set(height, pond);
    }
    this.#smoothTaken();
    this.depth.fill(0);
    this.flow.fill(0);
    const done = new Set();
    // Water that is elsewhere by now goes with the first one.
    for (const { from, area } of ponds.values()) {
      this.#lieFlat(from, area + rest, done);
      rest = 0;
    }
    this.#measure();
    this.before.set(this.surface);
  }

  /** Fill up the space around some cells with this much water. Those in `done` have theirs. */
  #lieFlat(from, left, done) {
    const mine = [];
    // If it runs over an edge into a deeper hole, the pool stays at that edge, and the rest fills the hole.
    for (let round = 0; round < 4 && left > 1e-9 && from.length; round++) {
      let [low, high] = [this.bottom, this.level + 20];
      for (let k = 0; k < 40; k++) {
        const level = (low + high) / 2;
        if (this.#volumeUnder(level, this.#reach(from, level, done)) > left) high = level;
        else low = level;
      }
      const reached = this.#reach(from, low, done);
      for (const c of reached) {
        this.depth[c] = this.#depthUnder(low, c);
        left -= this.depth[c] * this.step;
        done.add(c);
        mine.push(c);
      }
      from = [...this.#reach(from, high + 1e-6, new Set())].filter((c) => !done.has(c));
    }
    const wet = mine.filter((c) => this.depth[c] > 0);
    for (const c of wet) this.depth[c] += left / this.step / wet.length;
  }

  #depthUnder(level, c) {
    const { floor, ceiling } = this.cells[c];
    return Math.max(0, Math.min(level, ceiling) - floor - this.filled[c]);
  }

  #volumeUnder(level, cells) {
    let sum = 0;
    for (const c of cells) sum += this.#depthUnder(level, c) * this.step;
    return sum;
  }

  /** Every cell that water at this level gets to from some cells. */
  #reach(from, level, done) {
    const found = new Set(from.filter((c) => !done.has(c) && this.cells[c].floor < level));
    this.links ??= this.#linkAll();
    for (const c of found) {
      for (const { sill, to } of this.links[c]) if (sill < level && !done.has(to)) found.add(to);
    }
    return found;
  }

  #linkAll() {
    const links = this.cells.map(() => []);
    for (const { a, b, sill } of this.faces) {
      links[a].push({ sill, to: b });
      links[b].push({ sill, to: a });
    }
    return links;
  }

  /**
   * Take in where objects are now. Objects must be pushed by a surface that already allows for
   * them: with an answer that comes a step late, they would pump up the waves they float on.
   */
  settle() {
    this.before.set(this.surface);
    this.#smoothTaken();
    this.#measure();
  }

  update(dt) {
    let isFull = false;
    this.cells.forEach(({ floor, ceiling }, c) => (isFull ||= this.depth[c] + this.filled[c] > (ceiling - floor) * 0.9));
    const steps = isFull ? FULL_SUBSTEPS : SUBSTEPS;
    for (let s = 0; s < steps; s++) this.#flow(dt / steps);
    this.#measure();
    this.taken.fill(0);
  }

  #headOf(c) {
    const { floor, ceiling } = this.cells[c];
    const deep = this.depth[c] + this.filled[c];
    const height = ceiling - floor;
    if (deep <= height) return floor + deep;
    return ceiling + Math.min(MOST_PRESSURE, (deep - height) / Math.max(0.01, height * GIVE));
  }

  #measure() {
    const { cells, surface, depth } = this;
    for (let c = 0; c < cells.length; c++) surface[c] = this.#headOf(c);
    this.#findCalm();
  }

  /** Water that hangs together has one average height. It rises when things sink into it. */
  #findCalm() {
    const { cells, faces, surface, depth, calm, filled } = this;
    const group = (this.group ??= new Int32Array(0)).length === cells.length ? this.group : (this.group = new Int32Array(cells.length));
    for (let c = 0; c < cells.length; c++) group[c] = c;
    const rootOf = (c) => {
      while (group[c] !== c) c = group[c] = group[group[c]];
      return c;
    };
    for (const { a, b } of faces) {
      if (depth[a] < FILM || depth[b] < FILM || Math.abs(surface[a] - surface[b]) > BASIN) continue;
      group[rootOf(a)] = rootOf(b);
    }
    const sums = new Map();
    for (let c = 0; c < cells.length; c++) {
      if (depth[c] < FILM) continue;
      const root = rootOf(c);
      const sum = sums.get(root) ?? { open: 0, height: 0, all: 0, heads: 0 };
      sum.all++;
      sum.heads += surface[c];
      if (surface[c] <= cells[c].ceiling) {
        sum.open++;
        sum.height += surface[c];
      }
      sums.set(root, sum);
    }
    /** The same for the largest body of water. */
    this.mean = -Infinity;
    let most = 0;
    for (const sum of sums.values()) {
      sum.mean = sum.open ? sum.height / sum.open : sum.heads / sum.all;
      if (sum.all > most) [this.mean, most] = [sum.mean, sum.all];
    }
    for (let c = 0; c < cells.length; c++) {
      if (depth[c] >= FILM) calm[c] = sums.get(rootOf(c)).mean;
      else if (filled[c] < FILM) calm[c] = -Infinity;
      // Where something has pushed all water aside, it goes by what is next to it.
    }
    if (this.hasLeant) this.#findCalmNearby();
    const passOn = ({ a, b, sill }) => {
      if (depth[a] < FILM && filled[a] >= FILM && calm[b] > sill) calm[a] = calm[b];
      if (depth[b] < FILM && filled[b] >= FILM && calm[a] > sill) calm[b] = calm[a];
    };
    for (const face of faces) passOn(face);
    for (let f = faces.length - 1; f >= 0; f--) passOn(faces[f]);
  }

  /**
   * Water that runs from one side of the page to the other has no one height, so go by what is near.
   * What is as far to both sides counts, or a slope would come out too high or too low at its ends.
   */
  #findCalmNearby() {
    const { cells, faces, surface, depth, calm } = this;
    const isNext = (from, to) => to >= 0 && depth[to] >= FILM && Math.abs(surface[to] - surface[from]) <= BASIN;
    const heights = calm.slice();
    for (let c = 0; c < cells.length; c++) {
      if (depth[c] < FILM) continue;
      let [left, right, sum, count] = [c, c, surface[c], 1];
      for (let k = 0; k < NEARBY; k++) {
        const a = cells[left].left < 0 ? -1 : faces[cells[left].left].a;
        const b = cells[right].right < 0 ? -1 : faces[cells[right].right].b;
        if (!isNext(left, a) || !isNext(right, b)) break;
        sum += surface[a] + surface[b];
        count += 2;
        [left, right] = [a, b];
      }
      heights[c] = sum / count;
    }
    calm.set(heights);
  }

  /** Spread out the steps between columns. */
  #smoothTaken() {
    const { cells, faces, calm } = this;
    // Not up onto dry land.
    const isJoined = (f) => f >= 0 && faces[f].sill < Math.max(calm[faces[f].a], calm[faces[f].b]);
    let line = this.taken;
    for (let pass = 0; pass < 2; pass++) {
      line = line.map((v, c) => {
        const { left, right } = cells[c];
        return ((isJoined(left) ? line[faces[left].a] : v) + 2 * v + (isJoined(right) ? line[faces[right].b] : v)) / 4;
      });
    }
    this.filled.set(line);
  }

  #flow(dt) {
    const { cells, faces, depth, flow, wasFlow, out, step, pullDown, pullAside } = this;
    const heads = (this.heads ??= new Float64Array(0)).length === cells.length ? this.heads : (this.heads = new Float64Array(cells.length));
    this.clock += dt;
    for (let c = 0; c < cells.length; c++) heads[c] = this.#headOf(c);
    wasFlow.set(flow);
    for (let f = 0; f < faces.length; f++) {
      const { a, b, sill, top } = faces[f];
      const [from, head] = heads[a] > heads[b] ? [a, heads[a]] : [b, heads[b]];
      // Water only crosses where it stands above the edge between them.
      const height = Math.min(head, top) - sill;
      const open = Math.min(DEEPEST, Math.max(Math.min(depth[from], height), SEEP * height));
      if (open <= 0 || depth[from] <= 0) {
        flow[f] = 0;
        continue;
      }
      const isUnder = head > top;
      let pull = (pullDown * (heads[a] - heads[b])) / step + pullAside;
      if (!isUnder && depth[a] > FILM && depth[b] > FILM) pull += this.#swell(cells[b].column);
      const last = this.#flowNext(cells[a], cells[a].left, wasFlow[f]);
      const next = this.#flowNext(cells[b], cells[b].right, wasFlow[f]);
      const most = open * FASTEST;
      const now = wasFlow[f] * (1 - (isUnder ? TUNNEL_FRICTION : FRICTION) * dt) + dt * open * pull + SMOOTHING * (last - 2 * wasFlow[f] + next);
      flow[f] = Math.min(most, Math.max(-most, now));
    }
    // A cell can't give away more than it holds.
    out.fill(0);
    for (let f = 0; f < faces.length; f++) out[flow[f] > 0 ? faces[f].a : faces[f].b] += Math.abs(flow[f]) * dt;
    for (let f = 0; f < faces.length; f++) {
      const from = flow[f] > 0 ? faces[f].a : faces[f].b;
      const has = depth[from] * step;
      if (out[from] > has) flow[f] *= has / out[from];
    }
    for (let f = 0; f < faces.length; f++) {
      const moved = (dt * flow[f]) / step;
      depth[faces[f].a] -= moved;
      depth[faces[f].b] += moved;
    }
    for (let c = 0; c < cells.length; c++) if (depth[c] < 0) depth[c] = 0;
  }

  /** The flow on the far side of a cell. Where ways part it says nothing about this one, or a tunnel would hold up the water over it. */
  #flowNext({ forks }, face, own) {
    if (forks) return own;
    return face < 0 ? 0 : this.wasFlow[face];
  }

  /** Wind pushes on the backs of waves that travel along with it, which makes them grow. */
  #swell(i) {
    const wind = this.wind[i];
    if (Math.abs(wind) < 0.5) return 0;
    const top = this.cells[this.firsts[i + 1] - 1];
    const deep = Math.min(DEEPEST, Math.max(0.2, this.level - top.floor));
    const speed = Math.sqrt(this.gravity * deep) * Math.sign(wind);
    const x = i * this.step + this.x - this.specs[0].x;
    let push = 0;
    for (const { length, share, phase } of SWELL) push += share * Math.sin(((x - speed * this.clock) * 2 * Math.PI) / length + phase);
    return push * wind * wind * SWELL_PUSH;
  }

  /** Where water falls over an edge now: [{ x, y, side, rate, to }], down to a height `to`. */
  falls() {
    const falls = [];
    this.faces.forEach(({ a, b, sill, top }, f) => {
      const side = Math.sign(this.flow[f]);
      if (Math.abs(this.flow[f]) < 0.03) return;
      const [from, to] = side > 0 ? [a, b] : [b, a];
      if (this.surface[to] > sill - FALL || this.depth[from] < FILM / 2) return;
      const x = this.x + this.cells[b].column * this.step;
      falls.push({ x, y: Math.min(top, sill + 0.05), side, rate: Math.abs(this.flow[f]), to: this.surface[to] });
    });
    return falls;
  }
}

const mix = (a, b, t) => a + (b - a) * t;
const heightOf = ({ sill, top }) => Math.min(top, 1e6) - sill;
const middleOf = (a, b) => Math.round(Math.max(a.floor, b.floor) * 5);

/** The open spaces between the ground at x, from low to high: [{ floor, ceiling }]. The highest has no ceiling. */
function openAt(x, solids, bottom) {
  const spans = [];
  for (const { points } of solids) {
    const cuts = [];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      if (a.x > x !== b.x > x) cuts.push(a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x));
    });
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) spans.push([cuts[i], cuts[i + 1]]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const open = [];
  let floor = bottom;
  for (const [low, high] of spans) {
    if (low - floor >= LEAST) open.push({ floor, ceiling: low });
    floor = Math.max(floor, high);
  }
  open.push({ floor, ceiling: Infinity });
  return open;
}

/** The opening between two spaces in columns side by side, with the ground between them. Null if there is none. */
function openingBetween(a, b, between) {
  let [sill, top] = [Math.max(a.floor, b.floor), Math.min(a.ceiling, b.ceiling)];
  for (const spans of between) {
    let best = null;
    for (const { floor, ceiling } of spans) {
      const next = [Math.max(sill, floor), Math.min(top, ceiling)];
      if (next[1] - next[0] >= LEAST && (!best || next[1] - next[0] > best[1] - best[0])) best = next;
    }
    if (!best) return null;
    [sill, top] = best;
  }
  return { sill, top };
}
