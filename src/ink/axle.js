import { convexHull, dist, pathLength, signedArea } from './geometry.js';

const MIN_ROUNDNESS = 0.83; // a circle is 1, a 2:1 oval 0.84 and a square 0.79
const AIM = 0.6; // how near a wheel's centre a line must go to be an axle, as a share of its radius
const RIM = 1.15; // a line that stays within this much of the radius is part of the wheel
const SNAP = 0.35; // axles this near the centre are moved onto it

/** The radius of a closed shape if it is round enough to take an axle, or 0. */
export function wheelRadius(points) {
  const hull = convexHull(points);
  const area = signedArea(hull);
  const round = (4 * Math.PI * area) / pathLength([...hull, hull[0]]) ** 2;
  return round >= MIN_ROUNDNESS ? Math.sqrt(area / Math.PI) : 0;
}

/** The middle of a wheel in the world. */
export const wheelCentre = ({ body, wheel }) => toWorld(body, wheel.centre);

/**
 * What a new line does to a wheel that it touches. A line that goes through the middle and out
 * again is an axle, and gives back the point to pin. Anything else joins the wheel: null.
 */
export const axlePoint = (points, stroke) => pointThrough(points, wheelCentre(stroke), stroke.wheel.radius);

/** The same for a round shape that isn't in the world yet. */
export function pointThrough(points, centre, radius) {
  let nearest = points[0];
  let furthest = 0;
  for (const p of points) {
    if (dist(p, centre) < dist(nearest, centre)) nearest = p;
    furthest = Math.max(furthest, dist(p, centre));
  }
  const d = dist(nearest, centre);
  if (furthest <= radius * RIM || d > radius * AIM) return null;
  return d < radius * SNAP ? centre : { x: nearest.x, y: nearest.y };
}

/**
 * Pin two drawings together, so that both can turn freely around the points `at` and `wheelAt`.
 * Returns the axle. If a drawing bends, its anchor is a spot that moves along with the ink.
 */
export function pin({ RAPIER, world }, frame, wheel, at, wheelAt = at) {
  const place = ({ body, bend }, p) => bend?.follow(toLocal(body, p)) ?? toLocal(body, p);
  const anchor = place(frame, at);
  const wheelAnchor = place(wheel, wheelAt);
  const joint = world.createImpulseJoint(RAPIER.JointData.revolute(anchor, wheelAnchor), frame.body, wheel.body, true);
  joint.setContactsEnabled(false);
  frame.bend?.axles.push(anchor);
  return { frame, wheel, joint, anchor, wheelAnchor };
}

/** Call after a drawing bent, to keep the pin in the same spot of its ink. */
export function movePin({ joint, anchor, wheelAnchor }) {
  joint.setAnchor1(anchor);
  joint.setAnchor2(wheelAnchor);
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
