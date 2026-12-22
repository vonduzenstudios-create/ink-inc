import { dist } from './geometry.js';

const PASSES = 3; // how often each small step is corrected
const SMALL_STEPS = 3; // in one step of the game, or more when a heavy load would make the light points shake
const MOST_SMALL_STEPS = 24;
const STEADY = 2; // how far a point may swing across the line in one small step, in radians: beyond this it would swing wider each time
const CALM = 0.45; // how quickly a swinging line comes to rest by itself, per second
const CALM_LOADED = 0.08; // the same for whatever hangs on it

/**
 * The motion of a limp line: a row of points, each at most `spacing` from the next.
 *
 * All the pulls along the line are worked out together, as one system of equations. Solving
 * them one after another, as jointed bodies in the physics engine do, lets a light rope stretch
 * and collapse under someone as heavy as the player. Here a load is simply extra weight on the
 * points it hangs from, and what an end is tied to takes part with its own weight.
 *
 * A piece can run around corners of the ground. It then pulls each of its points towards the corner
 * next to that, and slides over them like over a pulley.
 */
export class Chain {
  /**
   * @param points evenly spread along the line
   * @param length of the line when nothing pulls on it, in metres
   * @param density kg per metre
   * @param stiffness newtons that would stretch it to twice its length
   */
  constructor(points, { length, density, stiffness }) {
    this.nodes = points.map(({ x, y }) => ({ x, y, vx: 0, vy: 0 }));
    this.pulls = new Float64Array(points.length - 1); // newtons in each piece
    this.density = density;
    this.stiffness = stiffness;
    this.setLength(length);
  }

  setLength(length) {
    this.length = length;
    this.spacing = length / this.pulls.length;
    this.mass = this.density * this.spacing;
    this.give = this.spacing / this.stiffness;
  }

  /** Which piece a distance along the line is on, and how far along that piece, from 0 to 1. */
  locate(s) {
    const at = Math.min(this.pulls.length, Math.max(0, s / this.spacing));
    const i = Math.min(this.pulls.length - 1, Math.floor(at));
    return { i, t: at - i };
  }

  /**
   * One step of the game.
   * @param ends what each end is tied to, or null: { x, y, vx, vy, gravity, give(nx, ny) }, where
   *   gravity is { x, y }, or zero for something that doesn't fall, and
   *   give is how easily it moves in a direction (0 for something fixed, otherwise 1 / kg)
   * @param load something that hangs on it: { s, mass, push }, where push speeds it up sideways
   * @param flow(x, y) the air or water there: { x, y, thickness, lift }
   * @param around(a, b) the corners that a piece from a to b runs around, in order
   * @param slides whether it can slide over those corners
   * @param calm how quickly it comes to rest by itself, per second
   * @returns the push that each end gave to what it is tied to, in newton seconds
   */
  step(dt, { ends, load = null, gravity, flow, around = () => [], slides = true, calm = CALM }) {
    const { nodes, mass, spacing } = this;
    const count = nodes.length;
    const pieces = count - 1;
    // The harder the line is pulled, the faster its points swing across it.
    const swing = 2 * Math.sqrt(Math.max(...this.pulls) / (spacing * mass));
    const steps = Math.min(MOST_SMALL_STEPS, Math.max(SMALL_STEPS, Math.ceil((dt * swing) / STEADY)));
    const h = dt / steps;
    const give = this.give / (h * h);
    const given = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    const tied = (i) => (i === 0 ? ends[0] : i === pieces ? ends[1] : null);

    const ease = new Float64Array(count).fill(1 / mass);
    const extra = new Float64Array(count);
    if (load) {
      const { i, t } = this.locate(load.s);
      extra[i] = load.mass * (1 - t);
      extra[i + 1] = load.mass * t;
      ease[i] = 1 / (mass + extra[i]);
      ease[i + 1] = 1 / (mass + extra[i + 1]);
    }
    // The points next to a corner stay where they are, and hold the rest.
    const stuck = new Set();
    if (!slides) {
      for (let i = 0; i < pieces; i++) {
        if (around(nodes[i], nodes[i + 1]).length) stuck.add(i).add(i + 1);
      }
      for (const i of stuck) ease[i] = 0;
    }
    const flows = nodes.map(({ x, y }) => flow(x, y));
    for (const i of [0, pieces]) {
      const end = tied(i);
      if (end) Object.assign(nodes[i], { x: end.x, y: end.y, vx: end.vx, vy: end.vy });
    }

    // The direction of each piece where it leaves its first point, and where it gets to its second.
    const n = Array.from({ length: pieces }, () => ({ x: 0, y: 0 }));
    const m = Array.from({ length: pieces }, () => ({ x: 0, y: 0 }));
    const total = new Float64Array(pieces);
    const diagonal = new Float64Array(pieces);
    const beside = new Float64Array(pieces);
    const change = new Float64Array(pieces);
    this.pulls.fill(0);

    for (let step = 0; step < steps; step++) {
      nodes.forEach((p, i) => {
        const end = tied(i);
        if (end) {
          p.vx += end.gravity.x * h;
          p.vy += end.gravity.y * h;
        } else if (stuck.has(i)) p.vx = p.vy = 0;
        else {
          const { x, y, thickness, lift } = flows[i];
          const share = (extra[i] / (mass + extra[i])) || 0;
          const weight = 1 - lift * (1 - share);
          p.vx += gravity.x * weight * h;
          p.vy += gravity.y * weight * h;
          p.vx += (load?.push ?? 0) * share * h;
          const slower = 1 - (calm * (1 - share) + CALM_LOADED * share) * h;
          p.vx *= slower;
          p.vy *= slower;
          const drag = 1 - Math.exp(-thickness * Math.hypot(x - p.vx, y - p.vy) * (1 - share) * h);
          p.vx += (x - p.vx) * drag;
          p.vy += (y - p.vy) * drag;
        }
        p.fromX = p.x;
        p.fromY = p.y;
        p.x += p.vx * h;
        p.y += p.vy * h;
      });

      const corners = Array.from({ length: pieces }, (_, i) => around(nodes[i], nodes[i + 1]));
      total.fill(0);
      for (let pass = 0; pass < PASSES; pass++) {
        for (let i = 0; i < pieces; i++) {
          const [a, b] = [nodes[i], nodes[i + 1]];
          const [first, last] = [corners[i][0] ?? b, corners[i].at(-1) ?? a];
          let length = aim(n[i], a, first);
          if (corners[i].length) {
            for (let k = 1; k < corners[i].length; k++) length += dist(corners[i][k - 1], corners[i][k]);
            length += aim(m[i], last, b);
          } else Object.assign(m[i], n[i]);
          change[i] = length - spacing; // too long by this much
        }
        const easeOf = (i, along) => tied(i)?.give(along.x, along.y) ?? ease[i];
        for (let i = 0; i < pieces; i++) {
          // A piece that isn't stretched is slack, and pulls on nothing. Nor does one that is held at a corner.
          if ((change[i] <= 0 && total[i] <= 0) || (stuck.has(i) && stuck.has(i + 1))) {
            diagonal[i] = 1;
            change[i] = beside[i] = 0;
            if (i) beside[i - 1] = 0;
            continue;
          }
          diagonal[i] = easeOf(i, n[i]) + easeOf(i + 1, m[i]) + give;
          change[i] -= give * total[i];
          beside[i] = i + 1 < pieces ? -ease[i + 1] * (m[i].x * n[i + 1].x + m[i].y * n[i + 1].y) : 0;
        }
        solve(diagonal, beside, change);
        for (let i = 0; i < pieces; i++) {
          const pull = Math.max(change[i], -total[i]); // a line can pull, but not push
          total[i] += pull;
          const a = easeOf(i, n[i]) * pull;
          const b = easeOf(i + 1, m[i]) * pull;
          nodes[i].x += n[i].x * a;
          nodes[i].y += n[i].y * a;
          nodes[i + 1].x -= m[i].x * b;
          nodes[i + 1].y -= m[i].y * b;
          if (i === 0) add(given[0], n[i], pull / h);
          if (i === pieces - 1) add(given[1], m[i], -pull / h);
        }
      }
      for (const p of nodes) {
        p.vx = (p.x - p.fromX) / h;
        p.vy = (p.y - p.fromY) / h;
      }
      for (let i = 0; i < pieces; i++) this.pulls[i] += total[i] / (h * h) / steps;
    }
    return given;
  }
}

/** Point `way` from p to q. Returns how far that is. */
function aim(way, p, q) {
  const length = dist(p, q) || 1e-9;
  way.x = (q.x - p.x) / length;
  way.y = (q.y - p.y) / length;
  return length;
}

const add = (sum, { x, y }, k) => {
  sum.x += x * k;
  sum.y += y * k;
};

/** Solve a symmetric system in which each unknown only meets its neighbours. The answer replaces `right`. */
function solve(diagonal, beside, right) {
  const last = right.length - 1;
  for (let i = 1; i <= last; i++) {
    const k = beside[i - 1] / diagonal[i - 1];
    diagonal[i] -= k * beside[i - 1];
    right[i] -= k * right[i - 1];
  }
  right[last] /= diagonal[last];
  for (let i = last - 1; i >= 0; i--) right[i] = (right[i] - beside[i] * right[i + 1]) / diagonal[i];
}
