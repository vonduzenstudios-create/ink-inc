import { ShapeUtils, Vector2 } from 'three';
import { Bend } from './bend.js';
import {
  combineMass,
  convexHull,
  dist,
  dropFlatCorners,
  findLoop,
  isNearlyConvex,
  lineMass,
  polygonMass,
  refineLoop,
  resample,
  signedArea,
  simplify,
  smooth,
} from './geometry.js';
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

/** Make a dynamic body for a shape. Returns the body, the points around its centre, and how it bends. */
export function createStrokeBody({ RAPIER, world }, { points, closed }, ink) {
  if (ink.bendy) points = resample(points, BENDY_SPACING);
  // Closed shapes are solid. The rim is partly inside the fill, so count half of it.
  const mass = closed
    ? combineMass([polygonMass(points), lineMass(points, RADIUS, true)])
    : lineMass(points, LINE_WIDTH);
  const local = points.map((p) => ({ x: p.x - mass.centre.x, y: p.y - mass.centre.y }));

  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(mass.centre.x, mass.centre.y)
      .setAdditionalMassProperties(mass.area * ink.density, { x: 0, y: 0 }, mass.inertia * ink.density)
      .setAngularDamping(0.05)
      .setCcdEnabled(true),
  );
  if (ink.bendy) return { body, points: local, closed, bend: new Bend({ RAPIER, world }, body, local, ink) };
  for (const desc of colliderShapes(RAPIER, local, closed)) {
    // The mass is set on the body, because overlapping pieces would be counted twice.
    desc.setDensity(0).setFriction(ink.friction).setRestitution(ink.restitution);
    world.createCollider(desc, body);
  }
  return { body, points: local, closed, bend: null };
}

function colliderShapes(RAPIER, points, closed) {
  const flat = (list) => new Float32Array(list.flatMap((p) => [p.x, p.y]));

  // One smooth piece, so a round wheel rolls without bumping over seams. It needs far more
  // corners than the eye can see: every flat side costs a rolling wheel some speed.
  if (closed && isNearlyConvex(points, 0.02)) {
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
  if (closed) {
    const corners = outline.map((p) => new Vector2(p.x, p.y));
    for (const triangle of ShapeUtils.triangulateShape(corners, [])) {
      const [a, b, c] = triangle.map((i) => outline[i]);
      // Rapier can't use slivers with no area. The rim covers them anyway.
      if (Math.abs(signedArea([a, b, c])) > 1e-4) shapes.push(RAPIER.ColliderDesc.triangle(a, b, c));
    }
  }
  return shapes;
}

function simplifyLoop(points, tolerance) {
  const half = points.length >> 1;
  const first = simplify(points.slice(0, half + 1), tolerance);
  const second = simplify([...points.slice(half), points[0]], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}
