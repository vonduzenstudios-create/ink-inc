const STEP = 0.2; // metres between columns
const SUBSTEPS = 2;
const DEEPEST = 4; // waves in deeper water go no faster than this deep, which keeps the steps stable
const FRICTION = 0.3; // share of the flow lost per second
const SMOOTHING = 0.03; // evens out ripples too short to draw
const SEEP = 0.25; // share of the width that water still gets through beside something in the way
const STEEPEST = 0.35; // slope of a wave that floating things still feel; steeper ones break
const DETAIL = 0.05; // metres between the places where the ground under it is measured
const FILM = 0.02; // metres; a thinner layer of water counts as dry
const UNDER = 0.1; // metres below the bed that still count as in the pool, because things sink in a little
const SWELL = [ // waves that wind raises: length in metres, and how much of the push they take
  { length: 5.3, share: 0.5, phase: 0 },
  { length: 3.1, share: 0.32, phase: 2 },
  { length: 1.9, share: 0.18, phase: 4.4 },
];
const SWELL_PUSH = 0.03;

export const WATER_DENSITY = 38; // kg per square metre; the pen's ink is 42, so it sinks on its own

/**
 * A body of water, as a row of columns that flow into each other (the shallow water equations).
 * No water is ever made or lost, so filling a bucket lowers the pool a little, and pushing
 * something under raises it. Waves, wakes and sloshing all come from that.
 */
export class Pool {
  /**
   * @param spec { x, y, w, current } from the left end x to x + w, with the calm surface at y.
   * current is the speed of a steady stream in metres per second.
   * @param solids the level's ground, which gives the shape of the bed
   */
  constructor({ x, y, w, current = 0 }, solids, gravity = 20) {
    this.x = x;
    this.level = y;
    this.current = current;
    this.gravity = gravity;
    this.count = Math.round(w / STEP);
    this.step = w / this.count;
    const make = (n = this.count) => new Float64Array(n);
    this.bed = make();
    /** The same as `bed`, but every `detail` metres, so that it follows the walls of a hole. */
    this.floor = make(Math.round(w / DETAIL));
    this.detail = w / this.floor.length;
    this.setGround(solids);
    this.depth = make(); // of the water itself
    this.taken = make(); // height that objects take up in each column, set from outside
    this.filled = make(); // the same, smoothed
    this.flow = make(this.count + 1); // to the right across each side of a column
    this.wind = make(); // wind speed just above the surface, set from outside
    this.surface = make();
    this.before = make(); // the surface one step earlier, for drawing in between
    this.reset();
  }

  /** The ground has another shape now. The water stays as much as it was, and runs into any hole. */
  setGround(solids) {
    this.bed.forEach((_, i) => (this.bed[i] = bedAt(this.columnX(i), this.level, solids)));
    this.floor.forEach((_, i) => (this.floor[i] = bedAt(this.x + (i + 0.5) * this.detail, this.level, solids)));
  }

  /** Height of the ground under the pool at x. */
  floorAt(x) {
    return this.floor[Math.min(this.floor.length - 1, Math.max(0, Math.floor((x - this.x) / this.detail)))];
  }

  /** True if a place is over the bed of the pool, and not in a hole below it. Its water can be lower or higher. */
  holds(x, y) {
    return x >= this.x && x <= this.right && y > this.floorAt(x) - UNDER;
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

  reset() {
    this.clock = 0;
    this.taken.fill(0);
    this.filled.fill(0);
    this.flow.fill(0);
    this.wind.fill(0);
    this.depth.forEach((_, i) => (this.depth[i] = Math.max(0, this.level - this.bed[i])));
    this.#measure();
    this.before.set(this.surface);
  }

  /** Height of the surface, or -Infinity where there is no water. alpha blends the last two steps. */
  surfaceAt(x, alpha = 1) {
    const at = (x - this.x) / this.step - 0.5;
    if (at < -0.5 || at > this.count - 0.5) return -Infinity;
    const i = Math.min(this.count - 1, Math.max(0, Math.floor(at)));
    const j = Math.min(this.count - 1, i + 1);
    const t = Math.min(1, Math.max(0, at - i));
    const now = mix(this.surface[i], this.surface[j], t);
    if (alpha === 1) return now;
    return mix(mix(this.before[i], this.before[j], t), now, alpha);
  }

  /** How steeply the surface rises to the right. Floating things slide down it. */
  slopeAt(x) {
    const a = this.surfaceAt(x - this.step);
    const b = this.surfaceAt(x + this.step);
    return Number.isFinite(a) && Number.isFinite(b) ? Math.min(STEEPEST, Math.max(-STEEPEST, (b - a) / (2 * this.step))) : 0;
  }

  /** Speed of the water to the right. */
  speedAt(x) {
    const i = Math.min(this.count - 1, Math.max(0, Math.floor((x - this.x) / this.step)));
    const deep = Math.max(0.3, this.depth[i] + this.filled[i]);
    return this.current + Math.min(6, Math.max(-6, (this.flow[i] + this.flow[i + 1]) / 2 / deep));
  }

  /** An object takes up this much room, in square metres, around x. */
  displace(x, area) {
    const at = (x - this.x) / this.step - 0.5;
    const i = Math.floor(at);
    const t = at - i;
    if (i >= 0 && i < this.count) this.taken[i] += (area * (1 - t)) / this.step;
    if (i + 1 >= 0 && i + 1 < this.count) this.taken[i + 1] += (area * t) / this.step;
  }

  /** Pour in water around x, or take some out with a negative area. Returns how much it was. */
  pour(x, area) {
    const middle = Math.min(this.count - 3, Math.max(2, Math.floor((x - this.x) / this.step)));
    let moved = 0;
    for (let i = middle - 2; i <= middle + 2; i++) {
      const change = Math.max(-this.depth[i], area / 5 / this.step);
      this.depth[i] += change;
      moved += change * this.step;
    }
    return moved;
  }

  /** Raise or lower the surface everywhere, until there is this much water. */
  setVolume(area) {
    for (let pass = 0; pass < 4; pass++) {
      const wet = this.depth.reduce((n, depth) => n + (depth > FILM), 0);
      const change = (area - this.volume) / this.step / (wet || this.count);
      this.depth.forEach((depth, i) => (this.depth[i] = depth > FILM || !wet ? Math.max(0, depth + change) : depth));
    }
    this.#measure();
  }

  /** Push the surface down here and up beside it, as something fast going in does. */
  splash(x, speed, width = 0.6) {
    const reach = Math.max(2, Math.round(width / this.step));
    const middle = Math.floor((x - this.x) / this.step);
    for (let k = -reach; k <= reach; k++) {
      const face = middle + k;
      if (face < 1 || face >= this.count) continue;
      this.flow[face] += Math.sign(k) * (1 - Math.abs(k) / (reach + 1)) * speed * 0.12;
    }
  }

  /** Let the water lie flat around what is in it from the start, as if it had been there for long. */
  makeRoom() {
    const { volume } = this;
    this.#smoothTaken();
    this.depth.forEach((depth, i) => (this.depth[i] = Math.max(0, depth - this.filled[i])));
    this.setVolume(volume);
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
    for (let s = 0; s < SUBSTEPS; s++) this.#flow(dt / SUBSTEPS);
    this.#measure();
    this.taken.fill(0);
  }

  #measure() {
    let sum = 0;
    let wet = 0;
    for (let i = 0; i < this.count; i++) {
      this.surface[i] = this.bed[i] + this.depth[i] + this.filled[i];
      if (this.depth[i] < FILM) continue;
      sum += this.surface[i];
      wet++;
    }
    /** Average height of the surface. It rises when things sink into the water. */
    this.mean = wet ? sum / wet : -Infinity;
  }

  /** Spread out the steps between columns. */
  #smoothTaken() {
    let line = this.taken;
    for (let pass = 0; pass < 2; pass++) {
      line = line.map((v, i) => (line[Math.max(0, i - 1)] + 2 * v + line[Math.min(this.count - 1, i + 1)]) / 4);
    }
    this.filled.set(line);
  }

  #flow(dt) {
    const { bed, depth, filled, flow, step, gravity } = this;
    this.clock += dt;
    const keep = 1 - FRICTION * dt;
    let last = 0;
    for (let i = 1; i < this.count; i++) {
      const a = bed[i - 1] + depth[i - 1] + filled[i - 1];
      const b = bed[i] + depth[i] + filled[i];
      // Water only crosses where it stands above both beds.
      const sill = Math.max(bed[i - 1], bed[i]);
      const [from, top] = a > b ? [i - 1, a] : [i, b];
      const room = Math.min(depth[from], top - sill);
      const open = Math.min(DEEPEST, Math.max(room, SEEP * (top - sill)));
      if (open <= 0 || depth[from] <= 0) {
        last = flow[i];
        flow[i] = 0;
        continue;
      }
      const old = flow[i];
      let pull = (gravity * (a - b)) / step;
      if (depth[i] > FILM && depth[i - 1] > FILM) pull += this.#swell(i);
      flow[i] = old * keep + dt * open * pull + SMOOTHING * (last - 2 * old + flow[i + 1]);
      last = old;
    }
    flow[0] = flow[this.count] = 0;
    // A column can't give away more than it holds.
    for (let i = 0; i < this.count; i++) {
      const out = (Math.max(0, flow[i + 1]) + Math.max(0, -flow[i])) * dt;
      const has = depth[i] * step;
      if (out <= has) continue;
      const share = has / out;
      if (flow[i + 1] > 0) flow[i + 1] *= share;
      if (flow[i] < 0) flow[i] *= share;
    }
    for (let i = 0; i < this.count; i++) depth[i] = Math.max(0, depth[i] + (dt * (flow[i] - flow[i + 1])) / step);
  }

  /** Wind pushes on the backs of waves that travel along with it, which makes them grow. */
  #swell(i) {
    const wind = this.wind[Math.min(i, this.count - 1)];
    if (Math.abs(wind) < 0.5) return 0;
    const deep = Math.min(DEEPEST, Math.max(0.2, this.level - this.bed[i]));
    const speed = Math.sqrt(this.gravity * deep) * Math.sign(wind);
    const x = i * this.step;
    let push = 0;
    for (const { length, share, phase } of SWELL) push += share * Math.sin(((x - speed * this.clock) * 2 * Math.PI) / length + phase);
    return push * wind * wind * SWELL_PUSH;
  }
}

const mix = (a, b, t) => a + (b - a) * t;

/** Height of the ground under a pool at x. Where the ground rises out of it, the top of that ground. */
function bedAt(x, level, solids) {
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
  let bed = level;
  let found = false;
  for (const [low, high] of spans) {
    // Above the surface, only ground that the pool already runs into counts.
    if (found ? low > Math.max(bed, level) : low > level) break;
    bed = found ? Math.max(bed, high) : high;
    found = true;
  }
  return bed;
}
