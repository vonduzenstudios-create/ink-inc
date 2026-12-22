import { dist } from './geometry.js';

/**
 * The path of a stretched band from a to b with things pressing into it, as if it had no
 * friction: the shortest way around them all.
 * @param side which way they press from: 1 for the left of the way from a to b, or -1
 * @param presses points on them: { x, y, ... }
 * @returns a, the points that the band rests against, and b
 */
export function wrap(a, b, side, presses) {
  const length = dist(a, b) || 1e-9;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  const placed = presses.map((point) => {
    const dx = point.x - a.x;
    const dy = point.y - a.y;
    return { point, along: dx * ux + dy * uy, deep: side * (dx * uy - dy * ux) };
  });
  const pressing = placed.filter(({ along, deep }) => deep > 0 && along > 0 && along < length);
  pressing.sort((p, q) => p.along - q.along || p.deep - q.deep);
  const path = [];
  for (const next of [{ point: a, along: 0, deep: 0 }, ...pressing, { point: b, along: length, deep: 0 }]) {
    while (path.length > 1 && !bulges(path.at(-2), path.at(-1), next)) path.pop();
    path.push(next);
  }
  return path.map(({ point }) => point);
}

/** Whether q lies further out than the straight line from p to r. */
const bulges = (p, q, r) => (q.along - p.along) * (r.deep - p.deep) - (q.deep - p.deep) * (r.along - p.along) < -1e-9;

/** The direction in which a pull of 1 along the band pushes each place on its path. */
export function pushes(path) {
  const towards = (p, q) => {
    const d = dist(p, q) || 1e-9;
    return { x: (q.x - p.x) / d, y: (q.y - p.y) / d };
  };
  return path.map((p, i) => {
    const before = i ? towards(p, path[i - 1]) : { x: 0, y: 0 };
    const after = i + 1 < path.length ? towards(p, path[i + 1]) : { x: 0, y: 0 };
    return { x: before.x + after.x, y: before.y + after.y };
  });
}
