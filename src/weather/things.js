import { dist } from '../ink/geometry.js';
import { moveBy } from '../ink/bend.js';
import { pieceCount } from '../ink/parts.js';
import { updateMass } from '../ink/stroke.js';

const poseOf = (body) => ({ ...body.translation(), angle: body.rotation() });

const BENT = 0.035; // metres a drawing bends before its shape is worked out again

/**
 * The lines of a drawing, as lists of points. Gives back the same answer as last time until
 * they have bent enough to matter.
 */
export function feltShape(last, now) {
  const same = last?.every((points, k) => points.every((p, i) => dist(p, now[k][i]) < BENT));
  return same ? last : now;
}

/** A finished drawing, as Weather wants it. */
export function drawnThing(stroke) {
  const { body, bend, parts } = stroke;
  stroke.felt = feltShape(stroke.felt, parts.map((part) => bend?.pointsOf(part) ?? part.points));
  const { felt } = stroke;
  return {
    key: stroke,
    shape: felt,
    outlines: () => parts.map((part, k) => ({
      points: felt[k],
      closed: part.closed,
      width: part.ink.width,
      owners: Array.from({ length: part.closed ? part.points.length : pieceCount(part) }, (_, i) =>
        bend?.blockOf(part, part.closed ? 0 : i) ?? 0),
    })),
    pose: poseOf(body),
    body,
    art: stroke.group,
    lifts: parts.flatMap((part) => {
      const lift = part.fill?.lift;
      if (!lift) return [];
      const centre = bend ? moveBy(bend.poseOf(part), lift.centre) : lift.centre;
      return { ...lift, centre, owner: bend?.blockOf(part, 0) ?? 0 };
    }),
    onCargo(cargo) {
      stroke.cargo = cargo && { area: cargo.area * cargo.density, centre: cargo.centre, inertia: cargo.inertia * cargo.density };
      updateMass(stroke);
    },
    onLoad(loads) {
      stroke.loads = loads;
      if (bend) bend.loads = loads;
    },
  };
}

const EMPTY = { area: 0, centre: { x: 0, y: 0 }, inertia: 0, density: 0 };

/** Something solid that belongs to the level: { body, outline, art, vane }, with the outline around its body. */
export function levelThing({ body, outline, art, vane = 0 }) {
  return {
    ...levelScenery({ outline, art }),
    key: body.handle,
    pose: poseOf(body),
    body,
    vane, // how far the blades of a pinwheel reach
    // Water in a dent of a piece of land.
    onCargo(cargo) {
      const { area, centre, inertia, density } = cargo ?? EMPTY;
      body.setAdditionalMassProperties(area * density, centre, inertia * density, true);
      body.recomputeMassPropertiesFromColliders();
    },
  };
}

/** The same in a recording, where only its artwork moves. */
export function levelScenery({ outline, art }) {
  return {
    key: art,
    shape: outline, // a new one once it was cut
    outlines: () => [{ points: outline, closed: true, width: 0.1 }],
    pose: shownPose(art),
    art,
    solid: true,
  };
}

/** Where something is drawn. */
export const shownPose = ({ position, rotation }) => ({ x: position.x, y: position.y, angle: rotation.z });
