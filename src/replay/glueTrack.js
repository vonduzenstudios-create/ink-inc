import { emit } from '../core/events.js';
import { COAT_STEP, Coats, glueUnder } from '../ink/coats.js';
import { pathLength, resample } from '../ink/geometry.js';
import { GlueArt, showGlue } from '../ink/glueArt.js';
import { startOf } from '../ink/whiteout.js';
import { FRAME_RATE } from './format.js';
import { toPoints } from './shapes.js';

const SHIVER = 0.6; // seconds that glue is seen giving way before it tears

/** All of the glue in a replay. Strokes over glue that is there make it thicker, as in the game. */
export class GlueTrack {
  /** How near the weakest patch is to tearing, from 0 to 1. */
  strain = 0;
  #frames;
  #timeline;
  #parent;
  #stops;
  #laid = ''; // how much of each stroke was there the last time
  #patches = new Map(); // by the stop that laid them

  constructor({ frames }, timeline, parent) {
    this.#frames = frames;
    this.#timeline = timeline;
    this.#parent = parent;
    this.#stops = timeline.stops.filter(({ paint }) => paint?.ink === 'glue');
  }

  show(time, frame, dt) {
    if (!this.#stops.length) return;
    const isShown = ({ start, paint }) => time >= start && frame < Math.max(paint.until, paint.at + 1);
    if (dt !== Infinity) for (const [stop, { points }] of this.#patches) if (time >= stop.start && !isShown(stop)) emit('tear', points[points.length >> 1]);
    const progress = this.#stops.map((stop) => (time >= stop.start ? this.#timeline.progressOf(stop, time) : -1));
    const laid = this.#stops.map((stop, i) => `${progress[i]}${isShown(stop)}`).join();
    if (laid !== this.#laid) {
      this.#laid = laid;
      this.dispose();
      this.#lay(progress);
      for (const [stop, patch] of this.#patches) {
        if (!isShown(stop)) this.#patches.delete(stop);
        else this.#parent.add((patch.art = new GlueArt(patch.ink.width / 2)).group);
      }
      const patches = [...this.#patches.values()];
      for (const patch of patches) showGlue(patch, patches);
    }
    this.strain = 0;
    for (const [{ paint }, { art }] of this.#patches) {
      const left = paint.until < this.#frames ? (paint.until - frame) / FRAME_RATE : Infinity;
      const strain = Math.max(0, 1 - left / SHIVER);
      this.strain = Math.max(this.strain, strain);
      art.strain(strain, dt);
    }
  }

  /** Lay every stroke again, as far as it has come. */
  #lay(progress) {
    this.#stops.forEach((stop, i) => {
      if (progress[i] < 0) return;
      const { points: flat, width, spent, over, at } = stop.paint;
      const whole = toPoints(flat);
      const points = whole.length > 1 ? resample(startOf(whole, progress[i] * pathLength(whole)), COAT_STEP) : whole;
      const ink = { width: width / 100 };
      if (over) {
        const there = [...this.#patches].filter(([{ paint }]) => paint.until >= at).map(([, patch]) => patch);
        for (const p of points) glueUnder(there, p, ink.width)?.thicken(p, ((spent / 1000) * progress[i]) / points.length);
        return;
      }
      const patch = Object.assign(new Coats(), { ink });
      for (const p of points) patch.extend(p, spent / 1000 / points.length);
      this.#patches.set(stop, patch);
    });
  }

  dispose() {
    for (const { art } of this.#patches.values()) art?.dispose();
    this.#patches.clear();
  }
}
