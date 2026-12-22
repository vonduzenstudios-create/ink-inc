import { emit } from '../core/events.js';
import { toLocal, toWorld } from './axle.js';
import { moveBack, moveBy } from './bend.js';
import { readContacts } from './contacts.js';
import { containsPoint, dist } from './geometry.js';
import { GlueArt } from './glueArt.js';
import { METRES_PER_UNIT } from './inks.js';
import { nearestOn, partMass, pieceAt } from './parts.js';

/*
 * How strong glue is. A patch holds some weight for each unit of glue in it. With more than that on
 * it, it tears, and the more the sooner. So a platform on one dab falls soon after someone steps on
 * it, and more glue lasts longer. Ropes and elastic soak into the glue, which holds them better.
 */
/** Kilograms that a unit of glue holds for good. The player weighs 60. */
export const GLUE_HOLDS = 40;
/** Seconds that a patch lasts under twice the weight it holds. Under three times that weight it lasts half as long. */
export const GLUE_LASTS = 0.6;
/** How much of the weight on a rope or elastic its glue feels. */
export const GLUE_SPARES = 0.45;
/** It never tears faster than this, so that one can always see it coming. */
export const GLUE_WARNS = 0.35;

const RECOVERS = 4; // seconds in which a patch that nearly tore is as good as new again
const LOAD_SMOOTHING = 0.2; // seconds, so that a bump counts for less than a weight that stays
const GRIP = 0.4; // metres. A narrow patch resists being turned as if it held on this far from its middle
const MIN_STEP = 0.05; // metres between the points of a patch
const TIE_REACH = 0.1; // how far outside a patch a line may end and still be tied to it

/** Glue from one stroke of the brush: { points, ink, units }. It is on the page, not in the world. */
class Patch {
  gone = false;
  load = 0; // kg that hang on it
  pull = 0; // newtons in this step, before they are smoothed
  wear = 0; // it tears at 1

  constructor(at, ink) {
    this.points = [at];
    this.ink = ink;
    this.units = ink.dab;
    this.art = new GlueArt(ink.width / 2);
    this.art.set(this.points);
  }

  /** Kilograms it holds for good. */
  get strength() {
    return this.units * GLUE_HOLDS;
  }

  gapTo(p) {
    return this.nearest(p).d - this.ink.width / 2;
  }

  nearest(p) {
    return this.points.length > 1 ? nearestOn({ points: this.points, closed: false }, p) : { d: dist(p, this.points[0]), at: this.points[0] };
  }

  /** Returns true if it tears in this step. */
  update(dt, gravity) {
    this.load += (this.pull / gravity - this.load) * (1 - Math.exp(-dt / LOAD_SMOOTHING));
    this.pull = 0;
    const over = this.load / this.strength - 1;
    this.wear = Math.max(0, this.wear + dt * (over > 0 ? Math.min(over / GLUE_LASTS, 1 / GLUE_WARNS) : -1 / RECOVERS));
    return this.wear >= 1;
  }
}

/**
 * The glue pen, and everything that is stuck. Drawings stick where they are drawn over glue, or
 * where glue is brushed over them. A stuck drawing is held still by the page, but still bends.
 * Ropes and elastic are tied to glue in cords.js. It is one of the tools described in drawing.js.
 */
export class Glue {
  patches = [];
  #reserves;
  #scene;
  #physics;
  #ink;
  #getStrokes;
  #getAxles;
  #onTear;
  #line = null; // the patch that is being brushed on

  /**
   * @param getAxles gives the axles between drawings: { frame, wheel, anchor, wheelAnchor }
   * @param onTear is told of each patch that tears
   */
  constructor({ ink, reserves, scene, physics, getStrokes, getAxles = () => [], onTear = () => {} }) {
    this.#ink = ink;
    this.#reserves = reserves;
    this.#scene = scene;
    this.#physics = physics;
    this.#getStrokes = getStrokes;
    this.#getAxles = getAxles;
    this.#onTear = onTear;
  }

  press(at) {
    if (this.#reserves.left[this.#ink.id] < this.#ink.dab) return false;
    this.#reserves.take(this.#ink, this.#ink.dab);
    this.#line = new Patch({ ...at }, this.#ink);
    this.#scene.add(this.#line.art.group);
    return true;
  }

  move(to) {
    const { points } = this.#line;
    const from = points.at(-1);
    const step = dist(from, to);
    const t = Math.min(1, this.#reserves.metresLeft(this.#ink) / step);
    if (step < MIN_STEP || t < 1e-3) return;
    points.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    this.#reserves.spend(this.#ink, step * t);
    this.#line.units += (step * t * this.#ink.cost) / METRES_PER_UNIT;
    this.#line.art.set(points);
  }

  hold() {}

  release() {
    const patch = this.#line;
    this.#line = null;
    this.add(patch);
    emit('paint', patch);
  }

  /** What is being brushed on now would hold this many kg, at this place, or null. */
  get promise() {
    return this.#line && { kg: Math.round(this.#line.strength), at: this.#line.points.at(-1) };
  }

  /** Put a patch on the page. It sticks to the drawings under it. */
  add(patch) {
    this.patches.push(patch);
    for (const stroke of this.#getStrokes()) if (stroke.parts.some((part) => this.#touch(stroke, part, patch))) this.stick(stroke, [...(stroke.glue ?? []), patch]);
  }

  /** Make a patch without the pen, from points and the units of glue in it. */
  make(points, units) {
    const patch = new Patch(points[0], this.#ink);
    Object.assign(patch, { points, units });
    this.#scene.add(patch.art.group);
    this.add(patch);
    return patch;
  }

  /** The patches under a part of a drawing. */
  under(stroke, part) {
    return this.patches.filter((patch) => this.#touch(stroke, part, patch));
  }

  #touch(stroke, part, patch) {
    return this.#gripsOf(stroke, part, patch).length > 0;
  }

  /** The places where a part of a drawing lies on a patch: { x, y, i } in the world, where i is a point of the part. */
  #gripsOf({ body, bend }, part, patch) {
    const grips = [];
    const points = (bend?.pointsOf(part) ?? part.points).map((p) => toWorld(body, p));
    points.forEach((p, i) => patch.gapTo(p) < 0 && grips.push({ x: p.x, y: p.y, i }));
    // The middle of a filled shape sticks as well.
    if (part.fill?.ink) for (const p of patch.points) if (containsPoint(points, p)) grips.push({ x: p.x, y: p.y, i: 0 });
    return grips;
  }

  /** Hold a drawing with these patches, or let go of it if it lies on none of them. */
  stick(stroke, patches) {
    const { RigidBodyType } = this.#physics.RAPIER;
    const { body, bend, parts } = stroke;
    const grips = [...new Set(patches)].filter(({ gone }) => !gone).flatMap((patch) => {
      const list = parts.flatMap((part) => this.#gripsOf(stroke, part, patch).map((grip) => ({ ...grip, patch, part })));
      return list.map((grip) => ({ ...grip, share: 1 / list.length }));
    });
    const wasStuck = Boolean(stroke.glue);
    stroke.glue = grips.length ? new Set(grips.map(({ patch }) => patch)) : null;
    stroke.grips = grips;
    if (bend) {
      bend.anchors = grips.length ? grips.map(({ x, y, i, part, share, patch }) => {
        const pose = bend.poseOf(part, 1, pieceAt(part, i));
        const rest = moveBack(pose, toLocal(body, { x, y }));
        return { block: bend.blockOf(part, pieceAt(part, i)), rest, x, y, angle: body.rotation() + pose.angle, weight: share * patch.strength };
      }) : null;
      bend.reactions = [];
    }
    if (stroke.glue) {
      body.setLinvel({ x: 0, y: 0 }, false);
      body.setAngvel(0, false);
      body.setBodyType(RigidBodyType.Fixed, true);
    } else if (wasStuck) body.setBodyType(RigidBodyType.Dynamic, true);
  }

  /** What a line that ends at a point would be tied to: { at, glue: patches }, or null. */
  tieAt(p) {
    const gap = (patch) => patch.gapTo(p);
    const glue = this.patches.filter((patch) => gap(patch) < TIE_REACH);
    if (!glue.length) return null;
    const best = glue.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    if (gap(best) <= 0) return { at: { x: p.x, y: p.y }, glue };
    const { at, d } = best.nearest(p);
    const t = (best.ink.width / 2) * 0.9 / d;
    const inside = { x: at.x + (p.x - at.x) * t, y: at.y + (p.y - at.y) * t };
    return { at: inside, glue: glue.filter((patch) => patch.gapTo(inside) < 0.01) };
  }

  /** Hang this many newtons on the glue that a line is tied to, for this step. */
  bear({ glue }, newtons) {
    const total = glue?.reduce((sum, { strength }) => sum + strength, 0);
    for (const patch of glue ?? []) patch.pull += (newtons * GLUE_SPARES * patch.strength) / total;
  }

  /** One fixed step, after drawings and ropes have moved. */
  fixedUpdate(dt) {
    if (!this.patches.length) return;
    const gravity = Math.abs(this.#physics.world.gravity.y);
    for (const stroke of this.#getStrokes()) if (stroke.glue) this.#carry(stroke, dt, gravity);
    for (const patch of this.patches.filter((p) => p.update(dt, gravity))) this.#tear(patch);
  }

  /** Work out what each patch under a drawing has to hold, as if everything stood still. */
  #carry(stroke, dt, gravity) {
    const { body, bend, grips } = stroke;
    const hung = this.#axleLoads(stroke, dt, gravity);
    const forces = [...this.#forcesOn(stroke, dt, gravity), ...hung];
    const total = grips.reduce((sum, { share, patch }) => sum + share * patch.strength, 0);
    const weights = grips.map(({ share, patch }) => (share * patch.strength) / total);
    const middle = { x: 0, y: 0 };
    grips.forEach(({ x, y }, k) => {
      middle.x += weights[k] * x;
      middle.y += weights[k] * y;
    });
    const spread = grips.reduce((sum, p, k) => sum + weights[k] * dist(p, middle) ** 2, 0);
    let fx = 0;
    let fy = 0;
    let torque = 0;
    for (const f of forces) {
      fx += f.fx;
      fy += f.fy;
      torque += (f.x - middle.x) * f.fy - (f.y - middle.y) * f.fx + (f.torque ?? 0);
    }
    // Glue far from the middle keeps the drawing from turning. The rest twists the glue itself.
    const turn = torque / (spread + GRIP ** 2);
    const sums = new Map();
    const reactions = grips.map((grip, k) => {
      const force = { fx: weights[k] * (fx - turn * (grip.y - middle.y)), fy: weights[k] * (fy + turn * (grip.x - middle.x)) };
      const sum = sums.get(grip.patch) ?? { fx: 0, fy: 0, weight: 0 };
      sums.set(grip.patch, { fx: sum.fx + force.fx, fy: sum.fy + force.fy, weight: sum.weight + weights[k] });
      return { x: grip.x, y: grip.y, fx: -force.fx, fy: -force.fy, block: bend?.anchors[k].block };
    });
    for (const [patch, sum] of sums) patch.pull += Math.hypot(sum.fx, sum.fy) + sum.weight * Math.abs(turn) * GRIP;
    if (bend) bend.reactions = [...reactions, ...hung].map((f) => inBody(body, f));
  }

  /** Everything that pushes on a drawing, apart from glue and axles: { x, y, fx, fy, torque } in the world. */
  #forcesOn({ body, parts, loads, pulls = [] }, dt, gravity) {
    const { world } = this.#physics;
    const o = body.translation();
    const forces = parts.map((part) => {
      const { area: kg, centre } = partMass(part);
      return { ...toWorld(body, centre), fx: 0, fy: -kg * gravity };
    });
    for (let i = 0; i < body.numColliders(); i++) readContacts(world, body.collider(i), dt, (at, fx, fy) => forces.push({ x: at.x, y: at.y, fx, fy }));
    for (const load of loads?.values() ?? []) forces.push({ x: o.x, y: o.y, ...load });
    return [...forces, ...pulls];
  }

  /** What hangs on, or stands on, a stuck drawing by its axles. */
  #axleLoads(stroke, dt, gravity) {
    return this.#getAxles().flatMap(({ frame, wheel, anchor, wheelAnchor }) => {
      if (frame !== stroke && wheel !== stroke) return [];
      const [other, here] = frame === stroke ? [wheel, anchor] : [frame, wheelAnchor];
      if (other.glue) return [];
      const sum = this.#forcesOn(other, dt, gravity).reduce((s, f) => ({ fx: s.fx + f.fx, fy: s.fy + f.fy }), { fx: 0, fy: 0 });
      const { bend } = stroke;
      const block = bend && this.#blockAt(stroke, here);
      return [{ ...toWorld(stroke.body, block === null ? here : moveBy(bend.blocks[block].now, here)), ...sum, block }];
    });
  }

  #blockAt({ bend, parts }, p) {
    if (!bend) return null;
    const near = parts.map((part) => ({ part, ...nearestOn(part, p) })).reduce((a, b) => (b.d < a.d ? b : a));
    return bend.blockOf(near.part, pieceAt(near.part, near.i));
  }

  /** A torn patch is used up. What it held falls, unless other glue holds it too. */
  #tear(patch) {
    this.#drop(patch);
    for (const stroke of this.#getStrokes()) if (stroke.glue?.has(patch)) this.stick(stroke, [...stroke.glue]);
    emit('paintGone', patch);
    this.#onTear(patch);
  }

  #drop(patch) {
    patch.gone = true;
    patch.art.dispose();
    this.patches = this.patches.filter((p) => p !== patch);
  }

  /** Remember the patches on the page. Returns a function that puts them back, but sticks nothing to them. */
  save() {
    const saved = this.patches.map((patch) => ({ patch, state: { units: patch.units, load: patch.load, pull: patch.pull, wear: patch.wear } }));
    return () => {
      for (const patch of this.patches) if (!saved.some((s) => s.patch === patch)) this.#drop(patch);
      this.patches = saved.map(({ patch, state }) => {
        if (patch.gone) {
          patch.art = new GlueArt(patch.ink.width / 2);
          patch.art.set(patch.points);
          this.#scene.add(patch.art.group);
        }
        return Object.assign(patch, state, { gone: false });
      });
    };
  }

  render(alpha, realDt) {
    for (const { art, wear } of this.patches) art.strain(wear, realDt);
  }

  reset() {
    this.#line?.art.dispose();
    this.#line = null;
    for (const patch of [...this.patches]) this.#drop(patch);
  }
}

function inBody(body, { x, y, fx, fy, block }) {
  const cos = Math.cos(body.rotation());
  const sin = Math.sin(body.rotation());
  return { ...toLocal(body, { x, y }), fx: fx * cos + fy * sin, fy: fy * cos - fx * sin, block };
}
