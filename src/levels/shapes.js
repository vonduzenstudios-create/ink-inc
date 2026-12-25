import { CLOUD, GRASS, STONE } from '../art/palette.js';

/*
 * Shapes that many levels need.
 */

/** The outline of a box, counter-clockwise like all solids. */
export const box = (left, bottom, right, top) => [
  { x: left, y: bottom },
  { x: right, y: bottom },
  { x: right, y: top },
  { x: left, y: top },
];

const MARGIN = 8; // metres of ground outside the walls of the page and under it

/**
 * The ground of a level as one solid, with a wall on each side of the page.
 * @param profile the ground from left to right, as [x, y] pairs. It starts at the left wall and ends at the right one
 * @param sky how high the walls reach
 */
export function yard(profile, sky) {
  const points = profile.map(([x, y]) => ({ x, y }));
  const [first, last] = [points[0], points.at(-1)];
  const bottom = Math.min(...points.map(({ y }) => y)) - MARGIN;
  return {
    color: GRASS,
    points: [
      { x: first.x - MARGIN, y: bottom },
      { x: last.x + MARGIN, y: bottom },
      { x: last.x + MARGIN, y: sky },
      { x: last.x, y: sky },
      ...points.reverse(),
      { x: first.x, y: sky },
      { x: first.x - MARGIN, y: sky },
    ],
  };
}

/** A curve through [x, y] points, for slopes on which things shouldn't lose their speed on corners. */
export function smooth(points, step = 0.8) {
  const slopes = points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    return (b[1] - a[1]) / (b[0] - a[0]);
  });
  return points.slice(1).flatMap(([x1, y1], i) => {
    const [x0, y0] = points[i];
    const w = x1 - x0;
    const n = Math.max(1, Math.round(w / step));
    return Array.from({ length: n }, (_, k) => {
      const t = (k + 1) / n;
      const y = (1 + 2 * t) * (1 - t) ** 2 * y0 + t * (1 - t) ** 2 * w * slopes[i] + t * t * (3 - 2 * t) * y1 + t * t * (t - 1) * w * slopes[i + 1];
      return [x0 + w * t, y];
    });
  });
}

/** Clouds from [x, y, scale]. */
export const clouds = (list) => list.map(([x, y, scale]) => ({ x, y, scale, color: CLOUD }));

/** A block of stone that hangs on the page by superglue, so it looks purple. */
export const glued = (left, bottom, right, top) => ({ color: STONE, superglue: true, points: box(left, bottom, right, top) });

/** Thorns along a flat piece of ground. */
export const thornsOn = (left, right, y, height = 1) => ({ points: [{ x: left + 0.1, y }, { x: right - 0.1, y }], height });
