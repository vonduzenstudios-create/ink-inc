import { emit } from '../core/events.js';
import { toLocal, toWorld } from './axle.js';
import { moveBack, moveBy } from './bend.js';
import { COAT_STEP, Coats, glueUnder } from './coats.js';
import { readContacts } from './contacts.js';
import { containsPoint, dist } from './geometry.js';
import { GlueArt, showGlue } from './glueArt.js';
import { METRES_PER_UNIT } from './inks.js';
import { nearestOn, partMass, pieceAt } from './parts.js';

/*
 * How strong glue is. A patch holds some weight for each unit of glue in it. With more than that on
 * it, it tears, and the more the sooner. So a platform on one dab falls soon after someone steps on
 * it, and more glue lasts longer. Brushing over a patch adds to it (coats.js). Ropes and elastic soak into the glue, which holds them better.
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
const HOLD_WAIT = 0.3; // seconds the brush has to rest before it goes on laying glue
const HOLD_COATS = 1; // coats it then lays in a second
const TIE_REACH = 0.1; // how far outside a patch a line may end and still be tied to it,
const SNAP_REACH = 0.5; // or be pulled over to it

/** A bead of glue: { points, coats, ink, units }. It is on the page, not in the world. */
class Patch extends Coats {
  gone = false;
  load = 0; // kg that hang on it
  pull = 0; // newtons in this step, before they are smoothed
  wear = 0; // it tears at 1

  constructor(at, ink, units) {
    super();
    this.ink = ink;
    this.art = new GlueArt(ink.width / 2);
    this.extend(at, units);
  }

  /** Kilograms it holds for good. */
  get strength() {
    return this.units * GLUE_HOLDS;
  }

  gapTo(p) {
    return this.nearest(p).d - this.ink.width / 2;
  }

  /** More glue also mends what had nearly torn. */
  thicken(p, units) {
    const before = this.units;
    const laid = super.thicken(p, units);
    if (laid) this.wear *= before / this.units;
    return laid;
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
  #stroke = null; // of the brush: { at, bead: the patch it lays, on: the one it goes over, still: seconds, marks }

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

  /** How near the weakest patch is to tearing, from 0 to 1. */
  get strain() {
    return this.patches.reduce((most, { wear }) => Math.max(most, wear), 0);
  }

  press(at) {
    const { dab } = this.#ink;
    const under = glueUnder(this.patches, at, this.#ink.width);
    if (this.#left < (under ? 1e-3 : dab)) return false;
    this.#stroke = { at: { ...at }, bead: null, on: under, still: 0, marks: [] };
    if (under) this.#thicken(under, dab);
    else {
      this.#begin(at, dab);
      this.#reserves.take(this.#ink, dab);
      this.#stroke.marks.at(-1).spent = dab;
    }
    return true;
  }

  move(to) {
    const stroke = this.#stroke;
    const from = stroke.at;
    const length = dist(from, to);
    const steps = Math.floor(length / COAT_STEP);
    for (let i = 1; i <= steps && this.#left > 1e-3; i++) {
      const t = (i * COAT_STEP) / length;
      this.#step({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
    }
  }

  /** One short step of the brush: onto the bare page, or over glue that is there. */
  #step(at) {
    const stroke = this.#stroke;
    const units = Math.min(this.#left, (dist(stroke.at, at) * this.#ink.cost) / METRES_PER_UNIT);
    const last = stroke.at;
    stroke.at = at;
    stroke.still = 0;
    stroke.on = glueUnder(this.#all, at, this.#ink.width, stroke.bead);
    if (stroke.on) {
      stroke.bead = null;
      this.#thicken(stroke.on, units);
      return;
    }
    if (!stroke.bead) this.#begin(last, 0);
    stroke.bead.extend(at, units);
    this.#reserves.take(this.#ink, units);
    stroke.marks.find(({ patch }) => patch === stroke.bead).spent += units;
    this.#show(stroke.bead);
  }

  /** Resting on one spot goes on laying glue there. */
  hold(realDt) {
    const stroke = this.#stroke;
    stroke.still += realDt;
    const on = stroke.on ?? stroke.bead;
    if (stroke.still < HOLD_WAIT || on.gone) return;
    this.#thicken(on, on.coatAt(stroke.at) * HOLD_COATS * realDt);
  }

  release() {
    const { marks } = this.#stroke;
    this.#stroke = null;
    for (const { patch } of marks) if (patch) this.patches.push(patch);
    for (const mark of marks) emit('paint', mark.patch ? Object.assign(mark.patch, { spent: mark.spent }) : mark);
    for (const patch of new Set(marks.flatMap(({ patch, over }) => patch ?? [...over]))) if (!patch.gone) this.#stickAll(patch);
  }

  get #left() {
    return this.#reserves.left[this.#ink.id];
  }

  /** Every patch, with those of the stroke that is being brushed on. */
  get #all() {
    return [...this.patches, ...(this.#stroke?.marks ?? []).flatMap(({ patch }) => patch ?? [])];
  }

  /** Start a new patch. */
  #begin(at, units) {
    const patch = new Patch(at, this.#ink, units);
    this.#stroke.bead = patch;
    this.#stroke.marks.push({ patch, spent: 0 });
    this.#scene.add(patch.art.group);
    this.#show(patch);
  }

  #thicken(patch, units) {
    const { at, marks } = this.#stroke;
    const laid = patch.thicken(at, Math.min(units, this.#left));
    if (laid < 1e-6) return;
    this.#reserves.take(this.#ink, laid);
    let mark = marks.at(-1);
    if (!mark?.over || dist(mark.points.at(-1), at) > COAT_STEP * 1.5) marks.push((mark = { ink: this.#ink, over: new Set(), points: [at], spent: 0 }));
    if (mark.points.at(-1) !== at) mark.points.push(at);
    mark.over.add(patch);
    mark.spent += laid;
    this.#show(patch);
  }

  #show(patch) {
    showGlue(patch, this.#all);
  }

  /** What the glue under the brush would hold in kg, at this place, and whether it can't hold more, or null. */
  get promise() {
    const { at, on, bead } = this.#stroke ?? {};
    const patch = on ?? bead;
    return patch && !patch.gone ? { kg: Math.round(patch.strength), at, isFull: patch.isFullAt(at) } : null;
  }

  /** Hold the drawings under a patch with it. */
  #stickAll(patch) {
    for (const stroke of this.#getStrokes()) if (stroke.parts.some((part) => this.#touch(stroke, part, patch))) this.stick(stroke, [...(stroke.glue ?? []), patch]);
  }

  /** Make a patch without the pen, from points and the units of glue in it. */
  make(points, units) {
    const patch = new Patch(points[0], this.#ink, units / points.length);
    for (const p of points.slice(1)) patch.extend(p, units / points.length);
    this.#scene.add(patch.art.group);
    this.patches.push(patch);
    this.#show(patch);
    this.#stickAll(patch);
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
    if (part.fill?.ink && !part.cage) for (const p of patch.points) if (containsPoint(points, p)) grips.push({ x: p.x, y: p.y, i: 0 });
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

  /**
   * The nearest glue that a line that ends at a point can snap to: { at, glue, snapped }, or null.
   * @param from where the line started. Its end isn't pulled back to that glue.
   */
  snapAt(p, from = null) {
    let best = null;
    let least = SNAP_REACH;
    for (const patch of this.patches) {
      const gap = patch.gapTo(p);
      if (gap < least && !(from && patch.gapTo(from) < 0.01)) [least, best] = [gap, patch];
    }
    if (!best) return null;
    const { x, y } = best.nearest(p).at;
    return { at: { x, y }, glue: this.patches.filter((patch) => patch.gapTo({ x, y }) < 0.01), snapped: true };
  }

  /** Hang this many newtons on the glue that a line is tied to, for this step. */
  bear({ glue }, newtons) {
    const total = glue?.reduce((sum, { strength }) => sum + strength, 0);
    for (const patch of glue ?? []) patch.pull += (newtons * GLUE_SPARES * patch.strength) / total;
  }

  /** One fixed step, after drawings and ropes have moved. */
  fixedUpdate(dt) {
    if (!this.patches.length) return;
    const { gravity: g } = this.#physics.world;
    const gravity = Math.hypot(g.x, g.y);
    for (const stroke of this.#getStrokes()) if (stroke.glue) this.#carry(stroke, dt);
    for (const patch of this.patches.filter((p) => p.update(dt, gravity))) this.#tear(patch);
  }

  /** Work out what each patch under a drawing has to hold, as if everything stood still. */
  #carry(stroke, dt) {
    const { body, bend, grips } = stroke;
    const hung = this.#axleLoads(stroke, dt);
    const forces = [...this.#forcesOn(stroke, dt), ...hung];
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
  #forcesOn({ body, parts, loads, pulls = [] }, dt) {
    const { world } = this.#physics;
    const { gravity } = world;
    const o = body.translation();
    const forces = parts.map((part) => {
      const { area: kg, centre } = partMass(part);
      return { ...toWorld(body, centre), fx: kg * gravity.x, fy: kg * gravity.y };
    });
    for (let i = 0; i < body.numColliders(); i++) readContacts(world, body.collider(i), dt, (at, fx, fy) => forces.push({ x: at.x, y: at.y, fx, fy }));
    for (const load of loads?.values() ?? []) forces.push({ x: o.x, y: o.y, ...load });
    return [...forces, ...pulls];
  }

  /** What hangs on, or stands on, a stuck drawing by its axles. */
  #axleLoads(stroke, dt) {
    return this.#getAxles().flatMap(({ frame, wheel, anchor, wheelAnchor }) => {
      if (frame !== stroke && wheel !== stroke) return [];
      const [other, here] = frame === stroke ? [wheel, anchor] : [frame, wheelAnchor];
      if (other.glue) return [];
      const sum = this.#forcesOn(other, dt).reduce((s, f) => ({ fx: s.fx + f.fx, fy: s.fy + f.fy }), { fx: 0, fy: 0 });
      return [{ ...toWorld(stroke.body, here), ...sum, block: here.block }];
    });
  }

  /** A torn patch is used up. What it held falls, unless other glue holds it too. */
  #tear(patch) {
    this.#drop(patch);
    for (const stroke of this.#getStrokes()) if (stroke.glue?.has(patch)) this.stick(stroke, [...stroke.glue]);
    emit('paintGone', patch);
    emit('tear', middleOf(patch));
    this.#onTear(patch);
  }

  /** These patches let go, as if they had torn. */
  melt(patches) {
    for (const patch of patches) this.#tear(patch);
  }

  #drop(patch) {
    patch.gone = true;
    patch.art.dispose();
    this.patches = this.patches.filter((p) => p !== patch);
    showGlue(patch, this.#all);
  }

  render(alpha, realDt) {
    for (const { art, wear } of this.patches) art.strain(wear, realDt);
  }

  reset() {
    for (const { patch } of this.#stroke?.marks ?? []) patch?.art.dispose();
    this.#stroke = null;
    for (const patch of [...this.patches]) this.#drop(patch);
  }
}

const middleOf = ({ points }) => points[points.length >> 1];

function inBody(body, { x, y, fx, fy, block }) {
  const cos = Math.cos(body.rotation());
  const sin = Math.sin(body.rotation());
  return { ...toLocal(body, { x, y }), fx: fx * cos + fy * sin, fy: fy * cos - fx * sin, block };
}
