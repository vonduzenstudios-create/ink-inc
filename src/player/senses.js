import { inward, outward } from '../core/gravity.js';
import { BODY, MOVE, PUSH } from './tuning.js';

const SKIN = 0.04;
const WALL_NORMAL = 0.9;
const LEDGE_RISE = 0.6; // metres that the ground behind a ledge's edge may rise for the player to climb it
export const WALKABLE = Math.cos(MOVE.maxSlope);

/**
 * The shapes to look with for a body of some height. Bodies of every height have their feet in the
 * same place, so `lower` is how far their middle is below that of a standing one. `chest` is where
 * the middle of the torso is, and `torso` says from where to where it goes, from the feet.
 */
function shapesFor(RAPIER, height, [hip, shoulder]) {
  const r = BODY.cornerRadius;
  const half = height / 2;
  return {
    // Slightly slimmer than the real body, so walls never count as ground.
    feet: new RAPIER.RoundCuboid(BODY.halfWidth - r - 0.02, half - r, r),
    torso: new RAPIER.RoundCuboid(BODY.halfWidth - r, (shoulder - hip) / 2 - r, r),
    full: new RAPIER.RoundCuboid(BODY.halfWidth - r, half - r, r),
    clear: new RAPIER.RoundCuboid(BODY.halfWidth - r - 0.02, half - r - 0.02, r),
    lower: half - BODY.halfHeight,
    chest: (hip + shoulder) / 2 - half, // from the middle of this body, as cast() adds `lower`
  };
}

/**
 * Questions the player asks about the world around it. All places and directions, in both what they ask and what
 * they are told, are as the player sees them: with `turn` they stand on the page turned by that many radians, and
 * up is still up for them.
 */
export class Senses {
  constructor(RAPIER, world, body) {
    this.RAPIER = RAPIER;
    this.world = world;
    this.body = body;
    // Hip to shoulder only: a line lying at the player's shins is not a wall.
    this.tall = shapesFor(RAPIER, BODY.halfHeight * 2, [0.6, 1.3]);
    this.low = shapesFor(RAPIER, BODY.crouchHeight, [0.34, 0.7]);
    // What standing up takes, from the crouched head to the standing one.
    const [bottom, top] = [BODY.crouchHeight + 0.01, BODY.halfHeight * 2 - 0.02];
    this.rise = { shape: new RAPIER.Cuboid(BODY.halfWidth - 0.03, (top - bottom) / 2), y: (top + bottom) / 2 - BODY.halfHeight };
    this.turn = 0;
    this.crouch(false);
  }

  /** From now on, look with the body that the player has while crouched, or while standing. */
  crouch(crouched) {
    Object.assign(this, crouched ? this.low : this.tall);
  }

  /** Whether a crouched player has room to stand up. */
  canStand(pos) {
    return !this.world.intersectionWithShape(
      outward({ x: pos.x, y: pos.y + this.rise.y }, this.turn), this.turn, this.rise.shape,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body,
    );
  }

  /** How high the space is over a crouched player and just ahead of them, from their feet, up to `most`. */
  headroom(pos, ahead, most) {
    const from = 0.55;
    let room = most;
    for (const x of [-0.2 * Math.sign(ahead), 0, ahead / 2, ahead]) {
      const hit = this.ray({ x: pos.x + x, y: pos.y - BODY.halfHeight + from }, { x: 0, y: 1 }, most - from);
      if (hit && hit.distance > 0) room = Math.min(room, from + hit.distance);
    }
    return Math.max(room, BODY.crouchHeight);
  }

  /** `from` is where the middle of a standing body would be, also for the shapes of a crouched one. */
  cast(shape, from, dir, distance, accept) {
    const hit = this.world.castShape(
      outward({ x: from.x, y: from.y + this.lower }, this.turn), this.turn, outward(dir, this.turn), shape, 0, distance, true,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body, accept,
    );
    if (!hit) return null;
    return {
      collider: hit.collider,
      distance: hit.time_of_impact,
      normal: inward(hit.normal1, this.turn),
      point: inward(hit.witness1, this.turn),
      body: hit.collider.parent(),
    };
  }

  ray(from, dir, distance) {
    const ray = new this.RAPIER.Ray(outward(from, this.turn), outward(dir, this.turn));
    const hit = this.world.castRayAndGetNormal(
      ray, distance, true,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body,
    );
    if (!hit) return null;
    return {
      distance: hit.timeOfImpact,
      normal: inward(hit.normal, this.turn),
      point: { x: from.x + dir.x * hit.timeOfImpact, y: from.y + dir.y * hit.timeOfImpact },
      body: hit.collider.parent(),
    };
  }

  isFree(at) {
    return !this.world.intersectionWithShape(
      outward({ x: at.x, y: at.y + this.lower }, this.turn), this.turn, this.clear,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, this.body,
    );
  }

  /** What the player stands on, looking down as far as `reach`. */
  ground(pos, reach) {
    const lift = 0.05;
    const from = { x: pos.x, y: pos.y + lift };
    const skipped = new Set();
    // Something that isn't floor can be hit first, such as a crate being pushed or what lands on their
    // head. Look past it for real ground. A scribble can have dozens of pieces there.
    for (;;) {
      const hit = this.cast(this.feet, from, { x: 0, y: -1 }, reach + SKIN + lift, (c) => !skipped.has(c.handle));
      if (!hit) return null;
      if (hit.normal.y >= WALKABLE) {
        hit.distance -= lift;
        return hit;
      }
      skipped.add(hit.collider.handle);
    }
  }

  /** A near-vertical surface at body height. `side` is -1 or 1. */
  wall(pos, side, reach = 0.06) {
    const from = { x: pos.x - side * 0.03, y: pos.y + this.chest };
    const hit = this.cast(this.torso, from, { x: side, y: 0 }, reach + 0.03);
    return hit && hit.normal.x * side < -WALL_NORMAL ? hit : null;
  }

  /**
   * The best place within reach to push something loose, or null: where its surface faces the way
   * the player walks, on a flat side rather than on a corner, and close to `height` above their
   * feet. What they can step onto or walk up is no obstacle.
   *
   * `tangent` is along the ground to the right, and `own` has the handles of what they stand on and
   * can't push. In the result, `y` is from the middle of the body, `nearest` is how far away the
   * nearest part of the thing is, and `hands` is where to draw the hands, which is higher up if
   * they would have to stoop.
   */
  hold(pos, side, tangent, height, own) {
    const reach = (up) => {
      const y = up - BODY.halfHeight;
      const hit = this.ray({ x: pos.x, y: pos.y + y }, { x: side, y: 0 }, BODY.halfWidth + PUSH.stretch);
      return hit?.body?.isDynamic() && hit.distance > 0 && !own.has(hit.body.handle) ? { ...hit, y } : null;
    };
    const hits = [];
    for (let up = PUSH.low; up <= BODY.halfHeight * 2; up += PUSH.handsApart / 2) hits.push(reach(up));
    const steep = (hit) => hit !== null && hit.normal.y < WALKABLE;
    // The part that is nearest, such as a corner that hangs over, has to be within easy reach.
    const nearest = (body) => Math.min(...hits.map((hit) => (hit?.body.handle === body.handle ? hit.distance : Infinity)));
    const tall = new Set(hits.filter((hit) => steep(hit) && hit.y + BODY.halfHeight > MOVE.stepHeight + 0.05).map((hit) => hit.body.handle));
    const goesOn = (a, b) => b?.body.handle === a.body.handle && a.normal.x * b.normal.x + a.normal.y * b.normal.y > PUSH.flat;
    let best = null;
    hits.forEach((hit, i) => {
      if (!steep(hit) || !tall.has(hit.body.handle) || nearest(hit.body) > BODY.halfWidth + PUSH.reach) return;
      const facing = -side * (hit.normal.x * tangent.x + hit.normal.y * tangent.y);
      if (facing < PUSH.facing) return;
      const flat = goesOn(hit, hits[i - 2]) || goesOn(hit, hits[i + 2]);
      const score = facing + (flat ? 0.4 : 0) - Math.abs(hit.y + BODY.halfHeight - height) * 0.15;
      if (!(best?.score >= score)) best = { ...hit, flat, score };
    });
    if (!best) return null;
    const higher = best.y + BODY.halfHeight < PUSH.comfort ? reach(PUSH.comfort) : null;
    const { distance, y } = higher?.body.handle === best.body.handle ? higher : best;
    return { ...best, nearest: nearest(best.body), hands: { x: side * distance, y } };
  }

  /** The way up from what a body rests on, or null if it is in the air. The player doesn't count. */
  restOf(body) {
    const up = { x: 0, y: 0 };
    for (let i = 0; i < body.numColliders(); i++) {
      const mine = body.collider(i);
      this.world.contactPairsWith(mine, (other) => {
        const { handle } = other.parent() ?? {};
        if (handle === this.body.handle || handle === body.handle) return;
        this.world.contactPair(mine, other, (manifold, flipped) => {
          if (!manifold.numSolverContacts()) return;
          const { x, y } = inward(manifold.normal(), this.turn);
          const sign = flipped ? 1 : -1;
          if (sign * y < 0.3) return; // a wall, or something on top of it
          up.x += sign * x;
          up.y += sign * y;
        });
      });
    }
    return up.y ? up : null;
  }

  /** True if something steep is right in front, even if it is only knee high. */
  blocked(pos, side) {
    const hit = this.cast(this.full, { x: pos.x, y: pos.y + 0.03 }, { x: side, y: 0 }, 0.06);
    return hit !== null && hit.normal.y < WALKABLE;
  }

  /** The top edge of a wall within reach of the hands. */
  ledge(pos, side) {
    const near = this.ledgeAt(pos, side, 0.13);
    if (near) return near;
    // Below its top a wall may bulge or lean out, as hand-drawn ones do, and keep the body away.
    if (!this.cast(this.full, pos, { x: side, y: 0 }, 0.13)) return null;
    return this.ledgeAt(pos, side, 0.26) ?? this.ledgeAt(pos, side, 0.39);
  }

  /** The same, for an edge up to `reach` from the player's side. */
  ledgeAt(pos, side, reach) {
    const x = pos.x + side * (BODY.halfWidth + reach);
    const top = pos.y + MOVE.hangReach + MOVE.grabRangeUp;
    const hit = this.ray({ x, y: top }, { x: 0, y: -1 }, MOVE.grabRangeUp + MOVE.grabRangeDown);
    // Distance 0 means the ray began inside something: the wall goes on up.
    if (!hit || hit.distance < 0.001 || hit.normal.y < 0.75) return null;
    // Find the wall's face just below its top edge.
    const face = this.ray(
      { x: pos.x, y: hit.point.y - 0.05 }, { x: side, y: 0 }, BODY.halfWidth + reach,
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
   * far they have to lean back on their way up, because the edge sticks out over them. `low` tells
   * that there is only room for them crouched.
   */
  footing(pos, ledge) {
    const stand = this.footingNow(pos, ledge);
    if (stand) return { ...stand, low: false };
    this.crouch(true);
    const low = this.footingNow(pos, ledge);
    this.crouch(false); // nobody hangs on a ledge crouched
    return low && { ...low, low: true };
  }

  footingNow(pos, { point, side }) {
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
    // Under a low ceiling there may only be room for a smaller step.
    const lifts = this.lower ? [1, 0.6, 0.3] : [1];
    for (const share of lifts) {
      const height = this.stepUp(pos, side, ahead, MOVE.stepHeight * share + 0.02);
      if (height) return height;
    }
    return null;
  }

  stepUp(pos, side, ahead, lift) {
    const raised = { x: pos.x, y: pos.y + lift };
    if (!this.isFree(raised)) return null;
    if (this.cast(this.full, raised, { x: side, y: 0 }, ahead + 0.08)) return null;
    const over = { x: pos.x + side * (ahead + 0.08), y: raised.y };
    const landing = this.cast(this.full, over, { x: 0, y: -1 }, lift);
    if (!landing || landing.normal.y < WALKABLE) return null;
    const height = raised.y - landing.distance - pos.y;
    return height > 0.015 ? height : null;
  }
}
