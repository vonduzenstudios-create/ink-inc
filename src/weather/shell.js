const CELL = 0.3; // metres between grid lines
const REACH = 0.2; // metres around a piece of outline at which drops are told about it
const DEEPEST = 0.3; // metres inside solid ground from which a drop still finds its way out

/** Which of its outlines a drop met last, and where: filled in by Shell.keepOut. */
export const touch = { x: 0, y: 0, hit: false, owner: 0 };

/**
 * The outline of one object, in its own frame, laid out so that thousands of drops can quickly
 * find the few pieces near them.
 */
export class Shell {
  /**
   * @param outlines [{ points, closed, width, owners }], as for Silhouette
   * @param solid true if nothing can be inside the outlines, such as for the ground. They must
   * run counter-clockwise. The lines of a drawing keep water on whichever side it is.
   */
  constructor(outlines, solid = false) {
    this.solid = solid;
    const list = [];
    for (const { points, closed, width, owners } of outlines) {
      const n = points.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const a = points[i];
        const b = points[(i + 1) % n];
        if (Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2) > 1e-6) list.push([a.x, a.y, b.x, b.y, width / 2, owners?.[i] ?? 0]);
      }
    }
    this.count = list.length;
    this.pieces = new Float64Array(list.flatMap((piece) => piece.slice(0, 5)));
    this.owners = Int32Array.from(list, (piece) => piece[5]);
    const thickest = Math.max(0, ...list.map((piece) => piece[4]));
    const pad = thickest + REACH;
    const span = (k) => [
      list.reduce((m, p) => Math.min(m, p[k], p[k + 2]), Infinity) - pad,
      list.reduce((m, p) => Math.max(m, p[k], p[k + 2]), -Infinity) + pad,
    ];
    [this.left, this.right] = span(0);
    [this.bottom, this.top] = span(1);
    this.cols = Math.max(1, Math.ceil((this.right - this.left) / CELL));
    this.rows = Math.max(1, Math.ceil((this.top - this.bottom) / CELL));
    /** Metres from the object's origin to the furthest place that matters. */
    this.reach = Math.hypot(Math.max(-this.left, this.right), Math.max(-this.bottom, this.top));
    this.#sort(list);
  }

  /** List the pieces near each cell of the grid, one cell after another. */
  #sort(list) {
    const cells = new Map();
    list.forEach(([ax, ay, bx, by, r], i) => {
      const pad = r + REACH;
      const far = pad + CELL * 0.71;
      const col = (x) => Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.left) / CELL)));
      const row = (y) => Math.min(this.rows - 1, Math.max(0, Math.floor((y - this.bottom) / CELL)));
      for (let c = col(Math.min(ax, bx) - pad); c <= col(Math.max(ax, bx) + pad); c++) {
        for (let q = row(Math.min(ay, by) - pad); q <= row(Math.max(ay, by) + pad); q++) {
          const x = this.left + (c + 0.5) * CELL;
          const y = this.bottom + (q + 0.5) * CELL;
          const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
          if (Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y) > far) continue;
          const cell = q * this.cols + c;
          if (cells.has(cell)) cells.get(cell).push(i);
          else cells.set(cell, [i]);
        }
      }
    });
    this.starts = new Int32Array(this.cols * this.rows + 1);
    const near = [];
    for (let cell = 0; cell < this.cols * this.rows; cell++) {
      this.starts[cell] = near.length;
      for (const i of cells.get(cell) ?? []) near.push(i);
    }
    this.starts[this.cols * this.rows] = near.length;
    this.near = Int32Array.from(near);
  }

  #cellAt(x, y) {
    if (!(x > this.left && x < this.right && y > this.bottom && y < this.top)) return -1;
    return Math.min(this.rows - 1, Math.floor((y - this.bottom) / CELL)) * this.cols + Math.min(this.cols - 1, Math.floor((x - this.left) / CELL));
  }

  /** True if a round thing of this size touches the outline here. */
  touches(x, y, radius) {
    const cell = this.#cellAt(x, y);
    if (cell < 0) return false;
    const { pieces, near, starts } = this;
    for (let n = starts[cell]; n < starts[cell + 1]; n++) {
      const k = near[n] * 5;
      const ax = pieces[k];
      const ay = pieces[k + 1];
      const ex = pieces[k + 2] - ax;
      const ey = pieces[k + 3] - ay;
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
      if (Math.sqrt((x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2) < pieces[k + 4] + radius) return true;
    }
    return false;
  }

  /**
   * Move a drop out of the outline. It came from (fromX, fromY), in the frame of the object at
   * that time, so it can't slip through even if it is fast or the object is. The answer is in `touch`.
   */
  keepOut(fromX, fromY, x, y, radius) {
    if (this.solid) return this.#keepOutOfSolid(x, y, radius);
    touch.hit = false;
    const { pieces, near, starts } = this;
    for (let pass = 0; pass < 3; pass++) {
      const cell = this.#cellAt(x, y);
      if (cell < 0) break;
      let moved = false;
      for (let n = starts[cell]; n < starts[cell + 1]; n++) {
        const k = near[n] * 5;
        const ax = pieces[k];
        const ay = pieces[k + 1];
        const ex = pieces[k + 2] - ax;
        const ey = pieces[k + 3] - ay;
        const square = ex * ex + ey * ey;
        const along = ((x - ax) * ex + (y - ay) * ey) / square;
        const t = along < 0 ? 0 : along > 1 ? 1 : along;
        const qx = ax + ex * t;
        const qy = ay + ey * t;
        const gap = Math.sqrt((x - qx) ** 2 + (y - qy) ** 2);
        const reach = pieces[k + 4] + radius;
        // Which side it was on, and is on. Positive is to the left of the piece.
        const was = (fromY - ay) * ex - (fromX - ax) * ey;
        const is = (y - ay) * ex - (x - ax) * ey;
        let side = 0;
        if (was * is < 0) {
          const u = was / (was - is);
          const at = ((fromX + (x - fromX) * u - ax) * ex + (fromY + (y - fromY) * u - ay) * ey) / square;
          if (at >= 0 && at <= 1) side = Math.sign(was);
        }
        if (side) {
          const length = Math.sqrt(square);
          x = qx - (ey / length) * side * reach;
          y = qy + (ex / length) * side * reach;
        } else if (gap < reach - 1e-9) {
          if (gap < 1e-9) continue;
          x = qx + ((x - qx) / gap) * reach;
          y = qy + ((y - qy) / gap) * reach;
        } else continue;
        moved = true;
        touch.hit = true;
        touch.owner = this.owners[near[n]];
      }
      if (!moved) break;
    }
    // Squeezed between two lines, one can push it through the other. Then it stays where it was.
    if (touch.hit && this.#crosses(fromX, fromY, x, y)) {
      x = fromX;
      y = fromY;
    }
    touch.x = x;
    touch.y = y;
    return touch.hit;
  }

  /** The nearest piece tells if a drop is inside. The others may be the far side of thin ground. */
  #keepOutOfSolid(x, y, radius) {
    touch.hit = false;
    const { pieces, near, starts } = this;
    for (let pass = 0; pass < 4; pass++) {
      const cell = this.#cellAt(x, y);
      if (cell < 0) break;
      let best = -1;
      let nearest = DEEPEST;
      let isInside = false;
      let [qx, qy] = [0, 0];
      for (let n = starts[cell]; n < starts[cell + 1]; n++) {
        const k = near[n] * 5;
        const ax = pieces[k];
        const ay = pieces[k + 1];
        const ex = pieces[k + 2] - ax;
        const ey = pieces[k + 3] - ay;
        const along = ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey);
        const t = along < 0 ? 0 : along > 1 ? 1 : along;
        const gap = Math.sqrt((x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2);
        const inside = (y - ay) * ex - (x - ax) * ey > 0 && along > 0 && along < 1;
        if (gap >= nearest) continue;
        [best, nearest, isInside] = [n, gap, inside];
        [qx, qy] = [ax + ex * t, ay + ey * t];
      }
      if (best < 0) break;
      const k = near[best] * 5;
      const reach = pieces[k + 4] + radius;
      if (isInside) {
        const ex = pieces[k + 2] - pieces[k];
        const ey = pieces[k + 3] - pieces[k + 1];
        const length = Math.sqrt(ex * ex + ey * ey);
        x = qx + (ey / length) * reach;
        y = qy - (ex / length) * reach;
      } else if (nearest < reach - 1e-9 && nearest > 1e-9) {
        x = qx + ((x - qx) / nearest) * reach;
        y = qy + ((y - qy) / nearest) * reach;
      } else break;
      touch.hit = true;
      touch.owner = this.owners[near[best]];
    }
    touch.x = x;
    touch.y = y;
    return touch.hit;
  }

  #crosses(fromX, fromY, x, y) {
    const cell = this.#cellAt(x, y);
    if (cell < 0) return false;
    const { pieces, near, starts } = this;
    for (let n = starts[cell]; n < starts[cell + 1]; n++) {
      const k = near[n] * 5;
      const ax = pieces[k];
      const ay = pieces[k + 1];
      const ex = pieces[k + 2] - ax;
      const ey = pieces[k + 3] - ay;
      const was = (fromY - ay) * ex - (fromX - ax) * ey;
      const is = (y - ay) * ex - (x - ax) * ey;
      if (was * is >= 0) continue;
      const u = was / (was - is);
      const at = ((fromX + (x - fromX) * u - ax) * ex + (fromY + (y - fromY) * u - ay) * ey) / (ex * ex + ey * ey);
      if (at >= 0 && at <= 1) return true;
    }
    return false;
  }
}
