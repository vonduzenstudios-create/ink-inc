import { convexHull, dist, pathLength, signedArea } from './geometry.js';

const MIN_ROUNDNESS = 0.83; // a circle is 1, a 2:1 oval 0.84 and a square 0.79
const AIM = 0.6; // how near a wheel's centre the cursor must go, as a share of its radius
const SNAP = 0.35; // axles this near the centre are moved onto it

/** The radius of a closed shape if it is round enough to take an axle, or 0. */
export function wheelRadius(points) {
  const hull = convexHull(points);
  const area = signedArea(hull);
  const round = (4 * Math.PI * area) / pathLength([...hull, hull[0]]) ** 2;
  return round >= MIN_ROUNDNESS ? Math.sqrt(area / Math.PI) : 0;
}

/** True if a point is near enough to the middle of a wheel to mean "draw through this". */
export const aimsAtWheel = (stroke, at) =>
  stroke.wheel > 0 && dist(stroke.body.translation(), at) < stroke.wheel * AIM;

/** Where a line in world space should be pinned to a wheel, or null if it misses it. */
export function axlePoint(points, stroke) {
  const centre = stroke.body.translation();
  let nearest = points[0];
  for (const p of points) if (dist(p, centre) < dist(nearest, centre)) nearest = p;
  const d = dist(nearest, centre);
  if (d > stroke.wheel) return null;
  return d < stroke.wheel * SNAP ? centre : { x: nearest.x, y: nearest.y };
}

/** Pin two bodies together at a point in the world, so that both can turn freely around it. */
export function pin({ RAPIER, world }, frame, wheel, at) {
  const anchor = toLocal(frame, at);
  const joint = world.createImpulseJoint(RAPIER.JointData.revolute(anchor, toLocal(wheel, at)), frame, wheel, true);
  joint.setContactsEnabled(false);
  return anchor;
}

/** A point in the world as seen from a body. */
export function toLocal(body, p) {
  const o = body.translation();
  const cos = Math.cos(body.rotation());
  const sin = Math.sin(body.rotation());
  return { x: (p.x - o.x) * cos + (p.y - o.y) * sin, y: (p.y - o.y) * cos - (p.x - o.x) * sin };
}

/** A point on a body as seen from the world. */
export function toWorld(body, p) {
  const o = body.translation();
  const cos = Math.cos(body.rotation());
  const sin = Math.sin(body.rotation());
  return { x: o.x + p.x * cos - p.y * sin, y: o.y + p.x * sin + p.y * cos };
}
