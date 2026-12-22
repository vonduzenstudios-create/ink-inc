import { BODY, MOVE } from './tuning.js';

const SKIN = 0.04;
const WALL_NORMAL = 0.9;
const LEDGE_RISE = 0.6; // metres that the ground behind a ledge's edge may rise for the player to climb it
export const WALKABLE = Math.cos(MOVE.maxSlope);

/** Questions the player asks about the world around it. */
export class Senses {
  constructor(RAPIER, world, body) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.body = body;
    const r = BODY.cornerRadius;
    // Slightly slimmer than the real body, so walls never count as ground.
    this.feet = new RAPIER.RoundCuboid(BODY.halfWidth - r - 0.02, BODY.halfHeight - r, r);
    // Hip to shoulder only: a line lying at the player's shins is not a wall.
    this.torso = new RAPIER.RoundCuboid(BODY.halfWidth - r, 0.35 - r, r);
    this.full = new RAPIER.RoundCuboid(BODY.halfWidth - r, BODY.halfHeight - r, r);
    this.clear = new RAPIER.RoundCuboid(BODY.halfWidth - r - 0.02, BODY.halfHeight - r - 0.02, r);
  }

  cast(shape, from, dir, distance, accept) {
    const hit = this.world.castShape(
      from, 0, dir, shape, 0, distance, true,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body, accept,
    );
    if (!hit) return null;
    return {
      collider: hit.collider,
      distance: hit.time_of_impact,
      normal: hit.normal1,
      point: hit.witness1,
      body: hit.collider.parent(),
    };
  }

  ray(from, dir, distance) {
    const ray = new this.RAPIER.Ray(from, dir);
    const hit = this.world.castRayAndGetNormal(
      ray, distance, true,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body,
    );
    if (!hit) return null;
    return {
      distance: hit.timeOfImpact,
      normal: hit.normal,
      point: ray.pointAt(hit.timeOfImpact),
      body: hit.collider.parent(),
    };
  }

  isFree(at) {
    return !this.world.intersectionWithShape(
      at, 0, this.clear,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body,
    );
  }

  /** What the player stands on, looking down as far as `reach`. */
  ground(pos, reach) {
    const lift = 0.05;
    const from = { x: pos.x, y: pos.y + lift };
    const skipped = new Set();
    // Something steep at the player's side can be hit first, such as a crate
    // being pushed. Look past it for real ground.
    for (let tries = 0; tries < 4; tries++) {
      const hit = this.cast(this.feet, from, { x: 0, y: -1 }, reach + SKIN + lift, (c) => !skipped.has(c.handle));
      if (!hit) return null;
      if (hit.normal.y >= WALKABLE) {
        hit.distance -= lift;
        return hit;
      }
      skipped.add(hit.collider.handle);
    }
    return null;
  }

  /** A near-vertical surface at body height. `side` is -1 or 1. */
  wall(pos, side, reach = 0.06) {
    const from = { x: pos.x - side * 0.03, y: pos.y + 0.15 };
    const hit = this.cast(this.torso, from, { x: side, y: 0 }, reach + 0.03);
    return hit && hit.normal.x * side < -WALL_NORMAL ? hit : null;
  }

  /** True if something steep is right in front, even if it is only knee high. */
  blocked(pos, side) {
    const hit = this.cast(this.full, { x: pos.x, y: pos.y + 0.03 }, { x: side, y: 0 }, 0.06);
    return hit !== null && hit.normal.y < WALKABLE;
  }

  /** The top edge of a wall within reach of the hands. */
  ledge(pos, side) {
    const x = pos.x + side * (BODY.halfWidth + 0.13);
    const top = pos.y + MOVE.hangReach + MOVE.grabRangeUp;
    const hit = this.ray({ x, y: top }, { x: 0, y: -1 }, MOVE.grabRangeUp + MOVE.grabRangeDown);
    // Distance 0 means the ray began inside something: the wall goes on up.
    if (!hit || hit.distance < 0.001 || hit.normal.y < 0.75) return null;
    // Find the wall's face just below its top edge.
    const face = this.ray(
      { x: pos.x, y: hit.point.y - 0.05 }, { x: side, y: 0 }, BODY.halfWidth + 0.13,
    );
    if (!face) return null;
    // The hands go up and then over. Inside a loop its rim is in the way, so the player can't
    // grab the outside of what they stand in.
    const over = hit.point.y + 0.06;
    if (this.ray(pos, { x: 0, y: 1 }, over - pos.y)) return null;
    if (this.ray({ x: pos.x, y: over }, { x: side, y: 0 }, Math.abs(face.point.x - pos.x))) return null;
    const ledge = { point: { x: face.point.x, y: hit.point.y }, body: hit.body, side };
    // A nick in a rough wall is no ledge: there the wall goes on right behind it.
    const behind = { x: pos.x, y: hit.point.y + 0.3 };
    const wall = this.ray(behind, { x: side, y: 0 }, Math.abs(face.point.x - pos.x) + BODY.halfWidth * 2);
    return wall && !this.footing(pos, ledge) ? null : ledge;
  }

  /**
   * Where the middle of the body ends up when the player climbs a ledge from `pos`, or null if there
   * is no room. The ground behind a rough edge can rise a little further, or be bumpy. `out` is how
   * far they have to lean back on their way up, because the edge sticks out over them.
   */
  footing(pos, { point, side }) {
    const flat = { x: point.x + side * (BODY.halfWidth + 0.05), y: point.y + BODY.halfHeight + 0.04 };
    if (this.isFree(flat)) return { ...flat, out: this.wayUp(pos, flat, side) ?? 0 };
    for (const inward of [0.05, 0.2, 0.35, 0.5]) {
      const above = { x: point.x + side * (BODY.halfWidth + inward), y: flat.y + LEDGE_RISE };
      if (!this.isFree(above)) continue;
      const landing = this.cast(this.full, above, { x: 0, y: -1 }, LEDGE_RISE + 0.1);
      if (!landing || landing.normal.y < WALKABLE) continue;
      const stand = { x: above.x, y: above.y - landing.distance + 0.03 };
      const out = this.wayUp(pos, stand, side);
      if (out !== null) return { ...stand, out };
    }
    return null;
  }

  /** How far back the body has to lean to go straight up and then over to `stand`, or null. */
  wayUp(pos, stand, side) {
    const clear = (from, dir, distance) => !this.cast(this.clear, from, dir, distance);
    for (const out of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
      const from = { x: pos.x - side * out, y: pos.y };
      if (out && !clear(pos, { x: -side, y: 0 }, out)) return null;
      const top = { x: from.x, y: stand.y };
      if (clear(from, { x: 0, y: 1 }, stand.y - pos.y) && clear(top, { x: side, y: 0 }, Math.abs(stand.x - top.x))) return out;
    }
    return null;
  }

  /** The height of a small step just ahead that the player can walk up. */
  step(pos, side, ahead) {
    const blocked = this.cast(this.full, { x: pos.x, y: pos.y + 0.01 }, { x: side, y: 0 }, ahead);
    if (!blocked || blocked.normal.y >= WALKABLE) return null;
    const raised = { x: pos.x, y: pos.y + MOVE.stepHeight + 0.02 };
    if (!this.isFree(raised)) return null;
    if (this.cast(this.full, raised, { x: side, y: 0 }, ahead + 0.08)) return null;
    const over = { x: pos.x + side * (ahead + 0.08), y: raised.y };
    const landing = this.cast(this.full, over, { x: 0, y: -1 }, MOVE.stepHeight + 0.02);
    if (!landing || landing.normal.y < WALKABLE) return null;
    const height = raised.y - landing.distance - pos.y;
    return height > 0.015 ? height : null;
  }
}
