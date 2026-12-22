import { wrap } from './band.js';
import { containsPoint, dist, pathLength, resample } from './geometry.js';

/*
 * The way a stretched band takes around the ground. It is always the shortest one that can be
 * reached from where it was, so a band never jumps through a ledge to its other side.
 */

const MOST_ROUNDS = 400;

/**
 * The corners that a band can be caught on, from the outlines of a level. Each is a point just
 * off the ground, with `into` as the direction that leads into it.
 */
export function cornersOf(solids, gap) {
  return solids.flatMap(({ points }) =>
    points.flatMap((p, i) => {
      const a = points[(i + points.length - 1) % points.length];
      const b = points[(i + 1) % points.length];
      if (turn(a, p, b) <= 1e-6) return []; // outlines run counter-clockwise, so this one is a dent
      const u = towards(p, a);
      const v = towards(p, b);
      const length = Math.hypot(u.x + v.x, u.y + v.y) || 1;
      const into = { x: (u.x + v.x) / length, y: (u.y + v.y) / length };
      const corner = { x: p.x - into.x * gap, y: p.y - into.y * gap, into };
      return solids.some((other) => containsPoint(other.points, corner)) ? [] : corner;
    }),
  );
}

/** Pull a path tight. Its ends stay, and it ends up resting on the corners in its way. */
export function tighten(path, corners) {
  const out = path.filter((p, i) => !i || dist(p, path[i - 1]) > 1e-9);
  if (out.length < 2) return [path[0], path.at(-1)];
  let i = 1;
  for (let round = 0; round < MOST_ROUNDS + path.length * 4 && i < out.length - 1; round++) {
    const [a, p, b] = [out[i - 1], out[i], out[i + 1]];
    if (p.into && holds(a, p, b)) {
      i++;
      continue;
    }
    const caught = corners.filter((c) => c !== a && c !== p && c !== b && inTriangle(c, a, p, b));
    const around = caught.length ? wrap(a, b, turn(a, p, b) > 0 ? 1 : -1, caught).slice(1, -1) : [];
    out.splice(i, 1, ...around);
    // What was straight before may not be any more, so look at the place before this one again.
    i = Math.max(1, i - 1);
  }
  return out;
}

/**
 * The corners that the straight way from a to b cuts off, in order. The points of a hanging rope stay
 * off the ground, but the line from one to the next can go through a corner.
 * @param reach how far inside a corner it may be
 */
export function cutOff(a, b, corners, reach) {
  const gap = dist(a, b);
  if (!gap) return [];
  const found = corners.flatMap((c) => {
    const along = ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / gap;
    if (along <= 0 || along >= gap) return [];
    const off = { x: a.x + ((b.x - a.x) * along) / gap - c.x, y: a.y + ((b.y - a.y) * along) / gap - c.y };
    return Math.hypot(off.x, off.y) < reach && off.x * c.into.x + off.y * c.into.y > 0 ? [{ c, along }] : [];
  });
  return found.sort((p, q) => p.along - q.along).map(({ c }) => c);
}

/** The path of a straight piece of band from a to b with things pressing into it, and the ground under it. */
export function press(a, b, side, presses, corners, depth = 0) {
  const path = wrap(a, b, side, presses);
  if (path.length < 3 || depth > 6) return path;
  // The band came straight down onto the first and last thing, from where it was at rest.
  const above = (p) => {
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / dist(a, b) ** 2;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  const left = tighten([a, above(path[1]), path[1]], corners);
  if (left.length > 2) return [...left.slice(0, -2), ...press(left.at(-2), b, side, presses, corners, depth + 1)];
  const right = tighten([path.at(-2), above(path.at(-2)), b], corners);
  if (right.length > 2) return [...press(a, right[1], side, presses, corners, depth + 1), ...right.slice(2)];
  return path;
}

/** This many points spread along a path, with one on each of its bends. */
export function spread(path, count) {
  const total = pathLength(path);
  if (total < 1e-6) return Array.from({ length: count }, () => ({ ...path[0] }));
  const points = resample(path, total / (count - 1));
  let along = 0;
  let next = 1;
  for (let i = 1; i < path.length - 1; i++) {
    along += dist(path[i - 1], path[i]);
    const k = Math.max(next, Math.round((along / total) * (count - 1)));
    if (k >= count - 1) break;
    points[k] = path[i];
    next = k + 1;
  }
  return points.map(({ x, y }) => ({ x, y }));
}

const turn = (a, b, c) => (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);

function towards(p, q) {
  const d = dist(p, q) || 1;
  return { x: (q.x - p.x) / d, y: (q.y - p.y) / d };
}

/** Whether a band from a to b is bent around a corner, rather than away from it. */
function holds(a, corner, b) {
  const bend = turn(a, corner, b);
  if (Math.abs(bend) < 1e-9) return false;
  const u = towards(corner, a);
  const v = towards(corner, b);
  return (u.x + v.x) * corner.into.x + (u.y + v.y) * corner.into.y > 0;
}

function inTriangle(p, a, b, c) {
  const whole = turn(a, b, c);
  if (Math.abs(whole) < 1e-9) return false;
  const sign = Math.sign(whole);
  return [turn(a, b, p), turn(b, c, p), turn(c, a, p)].every((t) => t * sign > 1e-9);
}
