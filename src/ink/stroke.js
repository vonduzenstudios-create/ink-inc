import { ShapeUtils, Vector2 } from 'three';
import { Bend } from './bend.js';
import {
  convexHull,
  dist,
  dropFlatCorners,
  findLoop,
  isNearlyConvex,
  lineMass,
  refineLoop,
  resample,
  signedArea,
  simplify,
  smooth,
} from './geometry.js';
import { Fill } from './fill.js';
import { LINE_WIDTH } from './inks.js';

const SPACING = 0.06;
const BENDY_SPACING = 0.12;
const RADIUS = LINE_WIDTH / 2;
// Rapier rejects convex shapes whose corners turn by less than about 0.026 radians.
const MIN_TURN = 0.03;

/** The loop a raw path would close into, or null. Bendy lines never close. */
export function loopOf(raw, ink) {
  return ink.bendy ? null : findLoop(resample(raw, SPACING), SPACING);
}

/** Turn the raw path of the pen into the shape that will exist in the world. */
export function shapeStroke(raw, ink) {
  const even = resample(raw, SPACING);
  const loop = loopOf(raw, ink);
  if (!loop) return { closed: false, points: smooth(even, 2) };
  return { closed: true, points: smooth(resample(loop, SPACING, true), 2, true) };
}

/**
 * Make a dynamic body for a shape. Returns the body and the points around its
 * centre, with a Bend if the ink is bendy, or a Fill if the shape is closed and can hold ink.
 * `pinned` lists bodies that the shape is about to be pinned to, which may overlap it.
 */
export function createStrokeBody({ RAPIER, world }, { points, closed }, ink, pinned = []) {
  if (ink.bendy) points = resample(points, BENDY_SPACING);
  const mass = lineMass(points, LINE_WIDTH, closed);
  const local = points.map((p) => ({ x: p.x - mass.centre.x, y: p.y - mass.centre.y }));

  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(mass.centre.x, mass.centre.y)
      .setAdditionalMassProperties(mass.area * ink.density, { x: 0, y: 0 }, mass.inertia * ink.density)
      .setAngularDamping(0.05)
      .setCcdEnabled(true),
  );
  if (ink.bendy) return { body, points: local, closed, fill: null, bend: new Bend({ RAPIER, world }, body, local, ink) };

  // A loop drawn around something is a cage: only its outline is solid. An empty loop is
  // solid all through, which looks the same from outside and rolls more smoothly.
  const cage = closed && holdsSomething({ RAPIER, world }, points, pinned);
  for (const desc of colliderShapes(RAPIER, local, closed, cage)) {
    // The mass is set on the body, because overlapping pieces would be counted twice.
    desc.setDensity(0).setFriction(ink.friction).setRestitution(ink.restitution);
    world.createCollider(desc, body);
  }
  return { body, points: local, closed, bend: null, fill: closed && !cage ? new Fill(local) : null };
}

/** Update a body's weight and balance after ink was poured into it. */
export function applyFill(body, fill, ink) {
  const { area, centre, inertia } = fill.mass;
  body.setAdditionalMassProperties(area * ink.density, centre, inertia * ink.density, true);
}

function holdsSomething({ RAPIER, world }, points, pinned) {
  const ignored = new Set(pinned.map((body) => body.handle));
  const counts = (collider) => !ignored.has(collider.parent()?.handle);
  const none = undefined;
  return triangles(points).some(([a, b, c]) => {
    const triangle = new RAPIER.Triangle(a, b, c);
    return world.intersectionWithShape({ x: 0, y: 0 }, 0, triangle, none, none, none, none, counts) !== null;
  });
}

/** Split a closed outline into triangles, without slivers that have no area. */
function triangles(points) {
  const corners = points.map((p) => new Vector2(p.x, p.y));
  return ShapeUtils.triangulateShape(corners, [])
    .map((triangle) => triangle.map((i) => points[i]))
    .filter((triangle) => Math.abs(signedArea(triangle)) > 1e-4);
}

function colliderShapes(RAPIER, points, closed, cage) {
  const flat = (list) => new Float32Array(list.flatMap((p) => [p.x, p.y]));

  // One smooth piece, so a round wheel rolls without bumping over seams. It needs far more
  // corners than the eye can see: every flat side costs a rolling wheel some speed.
  if (closed && !cage && isNearlyConvex(points, 0.02)) {
    const hull = dropFlatCorners(convexHull(refineLoop(points, 3)), MIN_TURN);
    return [RAPIER.ColliderDesc.roundConvexPolyline(flat(hull), RADIUS)];
  }

  const outline = closed ? simplifyLoop(points, 0.002) : simplify(points, 0.01);
  const shapes = [];
  for (let i = 0; i < (closed ? outline.length : outline.length - 1); i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    shapes.push(
      RAPIER.ColliderDesc.capsule(dist(a, b) / 2, RADIUS)
        .setTranslation((a.x + b.x) / 2, (a.y + b.y) / 2)
        .setRotation(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2),
    );
  }
  if (closed && !cage) {
    // The rim covers any slivers this leaves out.
    for (const [a, b, c] of triangles(outline)) shapes.push(RAPIER.ColliderDesc.triangle(a, b, c));
  }
  return shapes;
}

function simplifyLoop(points, tolerance) {
  const half = points.length >> 1;
  const first = simplify(points.slice(0, half + 1), tolerance);
  const second = simplify([...points.slice(half), points[0]], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}
