import { startOf } from '../ink/whiteout.js';
import { WhiteoutArt } from '../ink/whiteoutArt.js';
import { pathLength } from '../ink/geometry.js';
import { toPoints } from './shapes.js';

/**
 * How each ink that is brushed onto the page looks in a replay: { inkId: (paint) => art }, where
 * paint is one of the run's `paints` (see format.js). The art has
 *   group                         a three.js object
 *   show(progress, { dt, left })  how much of the stroke is there, from 0 to 1, the seconds since
 *                                 the last time, and the seconds until it vanishes
 *   dispose()
 * Glue is in glueTrack.js, because its strokes add to each other.
 */
export const PAINT_ART = {
  whiteout({ points: flat, width }) {
    const points = toPoints(flat);
    const length = pathLength(points);
    const art = new WhiteoutArt(width / 100);
    let shown = -1;
    return {
      group: art.group,
      show(progress, { dt }) {
        if (progress !== shown) art.set(startOf(points, progress * length));
        // It lies over ground and drawings until they are erased, and then shows where they were.
        art.lift(progress < 1);
        if (progress === 1 && shown === 1) art.dry(dt);
        shown = progress;
      },
      dispose: () => art.dispose(),
    };
  },
};
