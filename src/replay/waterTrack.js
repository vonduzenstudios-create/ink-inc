import { POND } from '../weather/gates.js';

const NEAR = 0.35; // metres a drop may be from where it was seen before it is put right

/**
 * Keeps drops of water in a replay true to the run. Between the moments that were saved, the
 * water flows by itself again. Drops that ended up somewhere else are then put where they were.
 */
export class WaterTrack {
  #next = 0; // the first saved moment that isn't done
  #added = 0; // how many drops of a stroke that is being painted are there

  constructor({ water }, timeline, { paint, pools }) {
    this.timeline = timeline;
    this.paint = paint;
    this.pools = pools;
    const strokes = timeline.stops.filter((stop) => stop.paint?.ink === 'watercolor');
    let n = 0;
    this.moments = water.map((moment) => ({ ...moment, stop: moment.all ? null : strokes[n++] })).filter(({ all, stop }) => all || stop);
  }

  /** Show a time. After a jump, start from the last look at all the water. */
  show(time, frame, jumped) {
    const { moments, paint } = this;
    if (jumped) {
      paint.reset();
      this.#next = Math.max(0, moments.findLastIndex(({ all, at }) => all && at <= frame));
      this.#added = 0;
    }
    for (; this.#next < moments.length; this.#next++) {
      const { all, at, points, stop, pools } = moments[this.#next];
      if (all) {
        if (at > frame) return;
        pools?.forEach((area, i) => this.pools[i]?.setVolume(area / 1e4));
        this.#putRight(points);
        continue;
      }
      if (time < stop.start) return;
      const progress = this.timeline.progressOf(stop, time);
      const count = Math.floor((progress * points.length) / 2);
      for (; this.#added < count; this.#added++) paint.add(points[this.#added * 2] / 100, points[this.#added * 2 + 1] / 100, 0, 0, stop.start % 1);
      if (progress < 1) return;
      this.#added = 0;
    }
  }

  /** Make the drops lie as they did, and leave those alone that are already near enough. */
  #putRight(points) {
    const { paint } = this;
    const free = new Set(Array.from({ length: paint.count }, (_, i) => i));
    const missing = [];
    for (let k = 0; k < points.length; k += 2) {
      const [x, y] = [points[k] / 100, points[k + 1] / 100];
      let best = -1;
      let nearest = NEAR ** 2;
      for (const i of free) {
        const d = (paint.x[i] - x) ** 2 + (paint.y[i] - y) ** 2;
        if (d < nearest) [best, nearest] = [i, d];
      }
      if (best < 0) missing.push([x, y]);
      else free.delete(best);
    }
    // From the highest number down, because the last drop takes the number of one that is removed.
    for (const i of [...free].sort((a, b) => b - a)) paint.remove(i);
    for (const [x, y] of missing) paint.add(x, y, 0, 0, paint.gates.some((gate) => gate.reaches(paint, x, y)) ? POND : undefined);
  }
}
