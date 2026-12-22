/**
 * How each ink that is brushed onto the page looks in a replay: { inkId: (paint) => art }, where
 * paint is one of the run's `paints` (see format.js). The art has
 *   group                         a three.js object
 *   show(progress, { dt, left })  how much of the stroke is there, from 0 to 1, the seconds since
 *                                 the last time, and the seconds until it vanishes
 *   dispose()
 */
export const PAINT_ART = {};
