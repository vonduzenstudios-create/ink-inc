import { dist, pathLength } from './geometry.js';

/*
 * The two ends of magnet ink. The first half of every line is red and the second half is blue, and so
 * are the two halves of a loop. It goes by the order of a part's points, so nothing about it has to be
 * saved, and a magnet that is cut or snaps in two becomes two magnets, as in real life.
 * Has no three.js or physics, because the game, its artwork and replays all use it.
 */

const BEAD = 0.2; // metres of line that count as one spot
const SOFT = 0.15; // metres. Two spots never pull as if they were nearer than this

/** Cut a line, or a loop, into its red half and its blue half. */
export function halves(points, closed = false) {
  const path = closed ? [...points, points[0]] : points;
  const middle = pathLength(path) / 2;
  let from = 0;
  for (let i = 1; i < path.length; i++) {
    const step = dist(path[i - 1], path[i]);
    if (from + step >= middle && step > 0) {
      const t = (middle - from) / step;
      const cut = { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, y: path[i - 1].y + (path[i].y - path[i - 1].y) * t };
      return [[...path.slice(0, i), cut], [cut, ...path.slice(i)]];
    }
    from += step;
  }
  return [path, path];
}

/**
 * The spots that stand for a magnet in calculations: { i, length, pole }. i is a point of the line, length
 * is how many metres of it the spot stands for, and pole is the same but above 0 for red and below for blue.
 */
export function spotsOf(points, closed = false) {
  const path = closed ? [...points, points[0]] : points;
  const middle = pathLength(path) / 2;
  const spots = [];
  let from = 0; // where this spot's piece of the line starts
  let at = 0;
  let i = 0;
  for (let k = 1; k < path.length; k++) {
    at += dist(path[k - 1], path[k]);
    if (at - from < BEAD && k < path.length - 1) continue;
    const red = Math.max(0, Math.min(at, middle) - from);
    spots.push({ i: Math.floor((i + k) / 2) % points.length, length: at - from, pole: 2 * red - (at - from) });
    from = at;
    i = k;
  }
  return spots;
}

/** The spots of a line that lies still in the world: { x, y, pole }. */
export const spotsAlong = (points, closed) => spotsOf(points, closed).map(({ i, pole }) => ({ x: points[i].x, y: points[i].y, pole }));

/** How strongly a spot works on another one this far away. Times dx and dy it falls off with the square of the distance. */
export function nearness(dx, dy) {
  const near = dx * dx + dy * dy + SOFT * SOFT;
  return 1 / (near * Math.sqrt(near));
}

/** Which way a red spot would be pushed at a place, by spots { x, y, pole }. Longer means harder. */
export function fieldAt(p, spots) {
  let x = 0;
  let y = 0;
  for (const spot of spots) {
    const dx = p.x - spot.x;
    const dy = p.y - spot.y;
    const share = spot.pole * nearness(dx, dy);
    x += dx * share;
    y += dy * share;
  }
  return { x, y };
}
