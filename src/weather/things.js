import { dist } from '../ink/geometry.js';
import { pieceCount } from '../ink/parts.js';
import { updateMass } from '../ink/stroke.js';

const poseOf = (body) => ({ ...body.translation(), angle: body.rotation() });

const BENT = 0.05; // metres a drawing bends before its shape is worked out again

/** Where a drawing's lines are now. Keeps the same answer until they have bent enough to matter. */
function feltShape(stroke) {
  const { bend, parts } = stroke;
  const now = parts.map((part) => bend?.pointsOf(part) ?? part.points);
  const felt = stroke.felt;
  const same = felt?.parts === parts && now.every((points, k) =>
    points.every((p, i) => dist(p, felt.points[k][i]) < BENT));
  if (!same) stroke.felt = { parts, points: now };
  return stroke.felt;
}

/** A finished drawing, as Weather wants it. */
export function drawnThing(stroke) {
  const { body, bend, parts } = stroke;
  const felt = bend || !stroke.felt ? feltShape(stroke) : stroke.felt;
  return {
    key: stroke,
    shape: felt,
    outlines: () => parts.map((part, k) => ({
      points: felt.points[k],
      closed: part.closed,
      width: part.ink.width,
      owners: Array.from({ length: part.closed ? part.points.length : pieceCount(part) }, (_, i) =>
        bend?.blockOf(part, part.closed ? 0 : i) ?? 0),
    })),
    pose: poseOf(body),
    body,
    art: stroke.group,
    onCargo(cargo) {
      stroke.cargo = cargo && { area: cargo.area * cargo.density, centre: cargo.centre, inertia: cargo.inertia * cargo.density };
      updateMass(stroke);
    },
    onLoad(loads) {
      if (bend) bend.loads = loads;
    },
  };
}

/** Something solid that belongs to the level: { body, outline, art }, with the outline around its body. */
export function levelThing({ body, outline, art }) {
  return {
    key: body.handle,
    outlines: () => [{ points: outline, closed: true, width: 0.1 }],
    pose: poseOf(body),
    body,
    art,
  };
}
