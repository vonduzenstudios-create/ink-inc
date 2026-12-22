import { GlueArt } from '../ink/glueArt.js';
import { startOf } from '../ink/whiteout.js';
import { WhiteoutArt } from '../ink/whiteoutArt.js';
import { pathLength } from '../ink/geometry.js';

const SHIVER = 0.6; // seconds that glue is seen giving way before it tears

/**
 * How each ink that is brushed onto the page looks in a replay: { inkId: (paint) => art }, where
 * paint is one of the run's `paints` (see format.js). The art has
 *   group                         a three.js object
 *   show(progress, { dt, left })  how much of the stroke is there, from 0 to 1, the seconds since
 *                                 the last time, and the seconds until it vanishes
 *   dispose()
 */
export const PAINT_ART = {
  glue({ points: flat, width }) {
    const points = placesOf(flat);
    const length = pathLength(points);
    const art = new GlueArt(width / 200);
    let shown = -1;
    return {
      group: art.group,
      show(progress, { dt, left }) {
        if (progress !== shown) art.set(startOf(points, progress * length));
        shown = progress;
        art.strain(Math.max(0, 1 - left / SHIVER), dt);
      },
      dispose: () => art.dispose(),
    };
  },
  whiteout({ points: flat, width }) {
    const points = placesOf(flat);
    const length = pathLength(points);
    const art = new WhiteoutArt(width / 100);
    let shown = -1;
    return {
      group: art.group,
      show(progress, { dt }) {
        if (progress !== shown) art.set(startOf(points, progress * length));
        // It lies over the ground until that is erased, and then shows through the hole.
        art.lift(progress < 1);
        if (progress === 1 && shown === 1) art.dry(dt);
        shown = progress;
      },
      dispose: () => art.dispose(),
    };
  },
};

/** Points in metres from a flat list in centimetres. */
export const placesOf = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2] / 100, y: flat[i * 2 + 1] / 100 }));
