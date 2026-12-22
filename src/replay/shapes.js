import { ANGLE, BEND_POINTS } from './format.js';

/* Where the drawings of a replay are. Has no three.js, so the score server can use it too. */

/** Points in metres from a flat list in centimetres. */
export function toPoints(flat) {
  return Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2] / 100, y: flat[i * 2 + 1] / 100 }));
}

/** A smooth curve through saved places at some point from 0 to 1 along the line. */
export function along(values, axis, t, count = BEND_POINTS) {
  const at = t * (count - 1);
  const i = Math.min(Math.floor(at), count - 2);
  const k = at - i;
  const value = (n) => values[Math.min(count - 1, Math.max(0, n)) * 2 + axis];
  const [a, b, c, d] = [value(i - 1), value(i), value(i + 1), value(i + 2)];
  return b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
}

/** An open line as it is bent, from the values of its bends at one moment. */
export function bentLine(points, values) {
  const last = points.length - 1;
  return points.map((p, i) => ({
    x: p.x + along(values, 0, i / last) / 100,
    y: p.y + along(values, 1, i / last) / 100,
  }));
}

const moved = (points, x, y, angle) => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return points.map((p) => ({ x: x + p.x * cos - p.y * sin, y: y + p.x * sin + p.y * cos }));
};

/**
 * The outline of one part of a drawing in the world on a frame.
 * @param resampled gives evenly spread points along a line, which its bends are saved for
 */
export function placePart({ from, parts, bends, x, y, angle }, i, frame, resampled) {
  const { closed, points: flat } = parts[i];
  const at = frame - from;
  const values = bends[i]?.map((track) => track[at]);
  let points = toPoints(flat);
  if (values && closed) points = moved(points, values[0] / 100, values[1] / 100, values[2] * ANGLE);
  else if (values) points = bentLine(resampled(points), values);
  return moved(points, x[at] / 100, y[at] / 100, angle[at] * ANGLE);
}
