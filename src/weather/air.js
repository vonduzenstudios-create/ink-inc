import { containsPoint } from '../ink/geometry.js';

const CELL = 0.5; // metres
const MARGIN = 3; // metres of calm air kept around the wind
const PASSES = 14; // of the pressure solver in each step; it goes on from the last step's answer
const OVERSHOOT = 1.65;
const DRIVE = 0.9; // how fast air inside a wind picks up its speed again, per second
const WILDEST = 3; // times the speed of the strongest wind: no air is ever faster than that
const CALMING = 0.6; // how fast air outside of any wind settles, per second

const APART = 60; // metres of calm between winds that need nothing from each other

export const AIR_DENSITY = 1.2; // kg per square metre

/**
 * Air on a coarse grid that flows around whatever is in its way. Winds keep pushing it along,
 * and it can't pass through ground or ink. So there is shelter behind a wall, a slanted board
 * turns the wind, and two lines can squeeze it into a jet, without rules for any of that.
 *
 * Speeds are kept on the sides between cells (u across upright ones, v across level ones).
 * Each step moves the air along with itself, then finds the pressure that stops it from piling
 * up anywhere (a stable fluids solver).
 */
export class Air {
  /**
   * @param winds [{ x, y, w, h, vx, vy, gust, shelter }]: a box from its lower left corner, and
   * the wind in it. gust (0 to 1) is how much it comes and goes. shelter (0 to 1) is how much
   * weaker it is at the bottom of the box than at the top.
   */
  constructor(winds, solids, pools = []) {
    this.winds = winds;
    this.left = Math.min(...winds.map((w) => w.x)) - MARGIN;
    this.bottom = Math.min(...winds.map((w) => w.y)) - MARGIN;
    this.cols = Math.ceil((Math.max(...winds.map((w) => w.x + w.w)) + MARGIN - this.left) / CELL);
    this.rows = Math.ceil((Math.max(...winds.map((w) => w.y + w.h)) + MARGIN - this.bottom) / CELL);
    const { cols, rows } = this;
    this.u = new Float32Array((cols + 1) * rows);
    this.v = new Float32Array(cols * (rows + 1));
    this.u2 = this.u.slice();
    this.v2 = this.v.slice();
    this.pressure = new Float32Array(cols * rows);
    this.gather = new Float32Array(cols * rows);
    this.pools = pools;
    this.setGround(solids);
    this.openU = this.solidU.slice(); // 1 where air can cross a side now, 0 where something is in the way
    this.openV = this.solidV.slice();
    this.goalU = this.#goals(cols + 1, rows, 0, 0.5, 'vx');
    this.goalV = this.#goals(cols, rows + 1, 0.5, 0, 'vy');
    this.steady = [this.goalU.speed, this.goalV.speed];
    this.fastest = WILDEST * Math.max(...winds.map(({ vx = 0, vy = 0 }) => Math.hypot(vx, vy)));
    this.angle = 0;
    this.reset();
  }

  /** The ground has another shape now. */
  setGround(solids) {
    const { cols, rows } = this;
    this.solidU = this.#mask(cols + 1, rows, 0, 0.5, solids, this.pools); // 1 where there is no ground
    this.solidV = this.#mask(cols, rows + 1, 0.5, 0, solids, this.pools);
  }

  /**
   * The page is tipped by some radians. The wind doesn't blow on the page but over it, so it keeps
   * its way in the room, and turns on the page.
   */
  lean(angle) {
    if (angle === this.angle) return;
    this.angle = angle;
    const { cols, rows, steady } = this;
    // How fast each wind is across the sides that the other half of the grid has.
    this.across ??= [this.#goals(cols + 1, rows, 0, 0.5, 'vy').speed, this.#goals(cols, rows + 1, 0.5, 0, 'vx').speed];
    const { across } = this;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    this.goalU.speed = angle ? steady[0].map((speed, i) => speed * cos - across[0][i] * sin) : steady[0];
    this.goalV.speed = angle ? steady[1].map((speed, i) => speed * cos + across[1][i] * sin) : steady[1];
  }

  /** Start with the wind already blowing. */
  reset() {
    this.clock = 0;
    this.pressure.fill(0);
    this.openU.set(this.solidU);
    this.openV.set(this.solidV);
    const gusts = this.winds.map((wind) => gustOf(wind, 0));
    for (const [speeds, goals, open] of [[this.u, this.goalU, this.openU], [this.v, this.goalV, this.openV]]) {
      speeds.forEach((_, i) => (speeds[i] = goals.zone[i] < 0 ? 0 : goals.speed[i] * gusts[goals.zone[i]] * open[i]));
    }
    for (let i = 0; i < 20; i++) this.update(1 / 60);
    this.clock = 0;
  }

  /**
   * Put up something that air can't pass: a straight line from (ax, ay) to (bx, by). Call it
   * before each update. It closes every side whose two cells it comes between, which leaves no
   * gaps in a slanted line.
   */
  block(ax, ay, bx, by) {
    const { cols, rows } = this;
    const [x0, y0] = [(ax - this.left) / CELL - 0.5, (ay - this.bottom) / CELL - 0.5];
    const [x1, y1] = [(bx - this.left) / CELL - 0.5, (by - this.bottom) / CELL - 0.5];
    for (let r = Math.ceil(Math.min(y0, y1)); r < Math.max(y0, y1); r++) {
      const c = Math.ceil(x0 + ((x1 - x0) * (r - y0)) / (y1 - y0));
      if (r >= 0 && r < rows && c >= 0 && c <= cols) this.openU[r * (cols + 1) + c] = 0;
    }
    for (let c = Math.ceil(Math.min(x0, x1)); c < Math.max(x0, x1); c++) {
      const r = Math.ceil(y0 + ((y1 - y0) * (c - x0)) / (x1 - x0));
      if (c >= 0 && c < cols && r >= 0 && r <= rows) this.openV[r * cols + c] = 0;
    }
  }

  /** Whether a point lies on the grid. */
  covers(x, y) {
    return x >= this.left && y >= this.bottom && x <= this.left + this.cols * CELL && y <= this.bottom + this.rows * CELL;
  }

  /** Speed of the air at a point. */
  at(x, y) {
    const gx = (x - this.left) / CELL;
    const gy = (y - this.bottom) / CELL;
    if (gx < 0 || gy < 0 || gx > this.cols || gy > this.rows) return { x: 0, y: 0 };
    return {
      x: sample(this.u, this.cols + 1, this.rows, gx, gy - 0.5),
      y: sample(this.v, this.cols, this.rows + 1, gx - 0.5, gy),
    };
  }

  update(dt) {
    this.clock += dt;
    const { openU, openV } = this;
    this.#carry(dt);
    this.#drive(dt);
    this.#project();
    this.#tame();
    openU.set(this.solidU);
    openV.set(this.solidV);
  }

  /** Air takes its speed along: look back to where the air at each spot came from. */
  #carry(dt) {
    const { cols, rows, u, v, u2, v2 } = this;
    const back = dt / CELL;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const i = r * (cols + 1) + c;
        const up = sample(v, cols, rows + 1, c - 0.5, r + 0.5);
        u2[i] = sample(u, cols + 1, rows, c - u[i] * back, r - up * back);
      }
    }
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const along = sample(u, cols + 1, rows, c + 0.5, r - 0.5);
        v2[i] = sample(v, cols, rows + 1, c - along * back, r - v[i] * back);
      }
    }
    [this.u, this.u2, this.v, this.v2] = [u2, u, v2, v];
  }

  #drive(dt) {
    const gusts = this.winds.map((wind) => gustOf(wind, this.clock));
    const pickUp = 1 - Math.exp(-DRIVE * dt);
    const settle = Math.exp(-CALMING * dt);
    for (const [speeds, goals] of [[this.u, this.goalU], [this.v, this.goalV]]) {
      for (let i = 0; i < speeds.length; i++) {
        const zone = goals.zone[i];
        if (zone < 0) speeds[i] *= settle;
        else speeds[i] += (goals.speed[i] * gusts[zone] - speeds[i]) * pickUp;
      }
    }
  }

  /** Find the pressure that keeps as much air flowing out of every cell as into it. */
  #project() {
    const { cols, rows, u, v, openU, openV, pressure, gather } = this;
    for (let i = 0; i < u.length; i++) u[i] *= openU[i];
    for (let i = 0; i < v.length; i++) v[i] *= openV[i];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const w = r * (cols + 1) + c;
        gather[i] = u[w + 1] - u[w] + v[i + cols] - v[i];
      }
    }
    for (let pass = 0; pass < PASSES; pass++) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const w = r * (cols + 1) + c;
          const total = openU[w] + openU[w + 1] + openV[i] + openV[i + cols];
          if (total === 0) continue;
          // Air can leave through the outer edges of the grid, where the pressure is 0.
          let sum = -gather[i];
          if (c > 0) sum += openU[w] * pressure[i - 1];
          if (c < cols - 1) sum += openU[w + 1] * pressure[i + 1];
          if (r > 0) sum += openV[i] * pressure[i - cols];
          if (r < rows - 1) sum += openV[i + cols] * pressure[i + cols];
          pressure[i] += OVERSHOOT * (sum / total - pressure[i]);
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const w = r * (cols + 1) + c;
        if (!openU[w]) continue;
        const i = r * cols + c;
        u[w] -= (c < cols ? pressure[i] : 0) - (c > 0 ? pressure[i - 1] : 0);
      }
    }
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (!openV[i]) continue;
        v[i] -= (r < rows ? pressure[i] : 0) - (r > 0 ? pressure[i - cols] : 0);
      }
    }
  }

  /**
   * When something falls through a strong wind and shuts off a pocket of air, the pressure from the last
   * step can be so far off that the air there would shoot away, and take everything along.
   */
  #tame() {
    const { fastest } = this;
    let isWild = false;
    for (const speeds of [this.u, this.v]) {
      for (let i = 0; i < speeds.length; i++) {
        if (Math.abs(speeds[i]) <= fastest) continue;
        speeds[i] = fastest * Math.sign(speeds[i]);
        isWild = true;
      }
    }
    if (isWild) this.pressure.fill(0);
  }

  /** 1 where air can be, 0 inside the ground or under water. */
  #mask(cols, rows, dx, dy, solids, pools) {
    const open = new Float32Array(cols * rows).fill(1);
    for (let i = 0; i < open.length; i++) {
      const p = this.#place(i, cols, dx, dy);
      const wet = pools.some((pool) => pool.isPond(p.x, p.y));
      if (wet || solids.some(({ points }) => containsPoint(points, p))) open[i] = 0;
    }
    return open;
  }

  /** Which wind each side lies in, or -1, and the speed it has there. */
  #goals(cols, rows, dx, dy, key) {
    const zone = new Int8Array(cols * rows).fill(-1);
    const speed = new Float32Array(cols * rows);
    for (let i = 0; i < zone.length; i++) {
      const p = this.#place(i, cols, dx, dy);
      zone[i] = this.winds.findIndex((w) => p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h);
      const wind = this.winds[zone[i]];
      if (wind) speed[i] = (wind[key] ?? 0) * (1 - (wind.shelter ?? 0) * (1 - (p.y - wind.y) / wind.h));
    }
    return { zone, speed };
  }

  #place(i, cols, dx, dy) {
    return { x: this.left + ((i % cols) + dx) * CELL, y: this.bottom + (Math.floor(i / cols) + dy) * CELL };
  }
}

/**
 * The air around all winds of a level. Winds that are far apart each get a grid of their own, so the
 * calm between them costs no time. It is used just like Air.
 */
export function airOf(winds, solids, pools) {
  const groups = [];
  for (const wind of winds) {
    const near = groups.filter((group) => group.some((other) => areClose(wind, other)));
    for (const group of near) groups.splice(groups.indexOf(group), 1);
    groups.push([...near.flat(), wind]);
  }
  const airs = groups.map((group) => new Air(group, solids, pools));
  if (airs.length === 1) return airs[0];
  const each = (name) => (...args) => airs.forEach((air) => air[name](...args));
  return {
    winds,
    setGround: each('setGround'),
    lean: each('lean'),
    reset: each('reset'),
    block: each('block'),
    update: each('update'),
    at: (x, y) => airs.find((air) => air.covers(x, y))?.at(x, y) ?? { x: 0, y: 0 },
  };
}

/** Whether what one wind does could matter to the other, as when air has to go around through a cave. */
function areClose(a, b) {
  return a.x < b.x + b.w + APART && b.x < a.x + a.w + APART && a.y < b.y + b.h + APART && b.y < a.y + a.h + APART;
}

/** Gusts repeat the same way in every run. */
function gustOf({ gust = 0 }, t) {
  return 1 + gust * (0.55 * Math.sin(t * 0.9) + 0.3 * Math.sin(t * 2.3 + 1) + 0.15 * Math.sin(t * 4.1 + 2));
}

function sample(field, cols, rows, x, y) {
  const cx = Math.min(cols - 1.001, Math.max(0, x));
  const cy = Math.min(rows - 1.001, Math.max(0, y));
  const c = Math.floor(cx);
  const r = Math.floor(cy);
  const s = cx - c;
  const t = cy - r;
  const i = r * cols + c;
  return (field[i] * (1 - s) + field[i + 1] * s) * (1 - t) + (field[i + cols] * (1 - s) + field[i + cols + 1] * s) * t;
}
