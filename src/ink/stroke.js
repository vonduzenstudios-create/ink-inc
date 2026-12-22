import { ShapeUtils, Vector2 } from 'three';
import { Bend } from './bend.js';
import {
  combineMass,
  convexHull,
  dist,
  dropFlatCorners,
  findLoop,
  isNearlyConvex,
  refineLoop,
  resample,
  signedArea,
  simplify,
  smooth,
} from './geometry.js';
import { Fill } from './fill.js';
import { partMass } from './parts.js';

const SPACING = 0.06;
const BEND_SPACING = 0.12;
// Rapier rejects convex shapes whose corners turn by less than about 0.026 radians.
const MIN_TURN = 0.03;

/** The loop a raw path would close into, or null. */
export function loopOf(raw) {
  return findLoop(resample(raw, SPACING), SPACING);
}

/** Turn the raw path of the pen into the shape that will exist in the world. */
export function shapeStroke(raw) {
  const even = resample(raw, SPACING);
  const loop = loopOf(raw);
  if (!loop) return { closed: false, points: smooth(even, 2) };
  return { closed: true, points: smooth(resample(loop, SPACING, true), 2, true) };
}

/**
 * Make one part of a drawing from a shape in the world. `ignored` lists bodies that the part
 * will be joined or pinned to, which may overlap it. `isHolding` means that something is inside
 * the shape which the physics engine doesn't know about yet.
 */
export function makePart(physics, { points, closed }, ink, ignored = [], isHolding = false) {
  if (!closed) return { points: resample(points, BEND_SPACING), closed, ink, fill: null, cage: false };
  // A loop drawn around something is a cage: only its outline is solid. An empty loop is
  // solid all through, which looks the same from outside and rolls more smoothly.
  const cage = isHolding || holdsSomething(physics, points, ignored);
  return { points, closed, ink, cage, fill: new Fill(points, ink.width, cage) };
}

/**
 * Make a dynamic body for a drawing, from parts that are placed in the world. The parts then
 * move with the body: their points become relative to its centre. Returns the body, a
 * Bend if the drawing can bend, and the colliders of each piece of a part: a Map from part to arrays.
 */
export function createBody({ RAPIER, world }, parts, welds = []) {
  const mass = combineMass(parts.map(partMass));
  const { centre } = mass;
  for (const part of parts) movePart(part, (p) => ({ x: p.x - centre.x, y: p.y - centre.y }));
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(centre.x, centre.y)
      .setAdditionalMassProperties(mass.area, { x: 0, y: 0 }, mass.inertia)
      .setAngularDamping(0.05)
      .setCcdEnabled(true),
  );
  const colliders = new Map();
  for (const part of parts) {
    const { points, closed, cage, ink } = part;
    const pieces = closed ? [colliderShapes(RAPIER, points, ink.width / 2, cage)] : capsules(RAPIER, points, ink.width / 2);
    // The mass is set on the body, because overlapping pieces would be counted twice.
    const add = (desc) =>
      world.createCollider(desc.setDensity(0).setFriction(ink.friction).setRestitution(ink.restitution), body);
    colliders.set(part, pieces.map((descs) => descs.map(add)));
  }
  // Otherwise the engine reports no weight until its next step, and water would hurl the drawing away.
  body.recomputeMassPropertiesFromColliders();
  const bend = new Bend({ world }, body, { parts, welds }, colliders);
  return { body, bend: bend.hinges.length ? bend : null, colliders };
}

/** Move a part's points and the ink inside it. `to` maps an old place to the new one. */
export function movePart(part, to) {
  part.points = part.points.map(to);
  part.fill?.move(to);
  if (!part.rims) return;
  part.rims = part.rims.map((rim) => rim.map(to));
  part.scribble = { ...part.scribble, places: part.scribble.places.map(to) };
}

/** Update a drawing's weight and balance after ink was poured into it, or water got in. */
export function updateMass({ body, bend, parts, cargo }) {
  const { area, centre, inertia } = combineMass([...parts.map(partMass), ...(cargo ? [cargo] : [])]);
  body.setAdditionalMassProperties(area, centre, inertia, true);
  bend?.updateMass();
}

function holdsSomething({ RAPIER, world }, points, ignoredBodies) {
  const ignored = new Set(ignoredBodies.map((body) => body.handle));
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

/** The solid pieces of a closed shape. */
function colliderShapes(RAPIER, points, radius, cage) {
  const flat = (list) => new Float32Array(list.flatMap((p) => [p.x, p.y]));

  // One smooth piece, so a round wheel rolls without bumping over seams. It needs far more
  // corners than the eye can see: every flat side costs a rolling wheel some speed.
  if (!cage && isNearlyConvex(points, 0.02)) {
    const hull = dropFlatCorners(convexHull(refineLoop(points, 3)), MIN_TURN);
    return [RAPIER.ColliderDesc.roundConvexPolyline(flat(hull), radius)];
  }

  const outline = simplifyLoop(points, 0.002);
  const shapes = capsules(RAPIER, [...outline, outline[0]], radius).flat();
  if (!cage) {
    // The rim covers any slivers this leaves out.
    for (const [a, b, c] of triangles(outline)) shapes.push(RAPIER.ColliderDesc.triangle(a, b, c));
  }
  return shapes;
}

/** A list with one capsule for each piece of a line. */
function capsules(RAPIER, points, radius) {
  return points.slice(1).map((b, i) => {
    const a = points[i];
    const desc = RAPIER.ColliderDesc.capsule(dist(a, b) / 2, radius)
      .setTranslation((a.x + b.x) / 2, (a.y + b.y) / 2)
      .setRotation(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
    return [desc];
  });
}

function simplifyLoop(points, tolerance) {
  const half = points.length >> 1;
  const first = simplify(points.slice(0, half + 1), tolerance);
  const second = simplify([...points.slice(half), points[0]], tolerance);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}
