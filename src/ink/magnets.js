import { moveBy } from './bend.js';
import { toWorld } from './axle.js';
import { loadBend } from './cords.js';
import { containsPoint, distToSegment } from './geometry.js';
import { pieceAt } from './parts.js';
import { nearness, spotsOf } from './poles.js';

/*
 * How strong magnets are. Opposite colours pull together and equal colours push apart. Both colours
 * stick to steel. Every push has an equal one back on the other thing, so nothing can fly by its own magnets.
 */
/** Newtons for each metre of line that lies flat on steel. The player weighs 1200, so a metre holds them well. */
export const STEEL_HOLDS = 4000;
/** Metres from steel at which that is down to a quarter. */
export const STEEL_NEAR = 0.5;
/** How hard two magnets work on each other, in newtons for a metre of each that are a metre apart. */
export const MAGNET_FORCE = 500;
/** Nothing further away than this is felt. The last metre fades out. */
export const REACH = 4;

const WAKE = 0.05; // how much the push on something at rest has to change to wake it, compared to its weight

/** The force of steel on a metre of line at some distance from it, in newtons. */
export const steelPull = (gap) => (STEEL_HOLDS / (1 + Math.max(0, gap) / STEEL_NEAR) ** 2) * fade(gap);

const fade = (d) => Math.min(1, Math.max(0, REACH - d));

/** The lines of a part that are magnets, each with the way from its points to the body. */
function linesOf({ bend }, part) {
  if (!part.ink.poles) return [];
  // Of a piece that was cut out of a filled shape, only what is left of the outline is a magnet.
  if (part.rims) return part.rims.map((points) => ({ points, closed: false, placeOf: (i) => moveBy(poseOf(bend, part, 0), points[i]) }));
  const { points, closed } = part;
  return [{ points, closed, placeOf: (i) => moveBy(poseOf(bend, part, pieceAt(part, i)), points[i]) }];
}

const poseOf = (bend, part, piece) => bend?.poseOf(part, 1, piece) ?? { x: 0, y: 0, angle: 0 };

/** Every magnetic spot of a drawing in the world: { x, y, length, pole, block, width }. */
export function spotsIn(stroke) {
  const { body, bend, parts } = stroke;
  return parts.flatMap((part) => linesOf(stroke, part).flatMap(({ points, closed, placeOf }) =>
    known(points, closed).map(({ i, length, pole }) => {
      const { x, y } = toWorld(body, placeOf(i));
      return { x, y, length, pole, width: part.ink.width, block: bend?.blockOf(part, pieceAt(part, i)) };
    })));
}

const cache = new WeakMap(); // the points of a line never change, only where they are
function known(points, closed) {
  if (!cache.has(points)) cache.set(points, spotsOf(points, closed));
  return cache.get(points);
}

/** Adds up what pushes on one thing. */
class Push {
  fx = 0;
  fy = 0;
  torque = 0; // about the body's origin
  blocks = new Map();

  constructor(body, stroke = null) {
    this.body = body;
    this.stroke = stroke;
    this.origin = body?.translation();
  }

  add(at, fx, fy, block) {
    if (!this.body) return;
    const torque = (at.x - this.origin.x) * fy - (at.y - this.origin.y) * fx;
    this.fx += fx;
    this.fy += fy;
    this.torque += torque;
    if (block === undefined) return;
    const sum = this.blocks.get(block) ?? { fx: 0, fy: 0, torque: 0 };
    this.blocks.set(block, { fx: sum.fx + fx, fy: sum.fy + fy, torque: sum.torque + torque });
  }

  /** @param felt what bodies felt when they were last woken, by handle */
  apply(gravity, felt) {
    const { body, stroke, origin, fx, fy, torque } = this;
    if (stroke) {
      // Glue and axles have to hold this too, and it bends lines.
      stroke.pulls?.push({ ...origin, fx, fy, torque });
      if (stroke.bend) for (const [block, load] of this.blocks) loadBend(stroke.bend, block, load);
    }
    if (!body?.isDynamic()) return;
    if (body.isSleeping()) {
      const last = felt.get(body.handle) ?? { fx: 0, fy: 0 };
      if (Math.hypot(fx - last.fx, fy - last.fy) < WAKE * body.mass() * gravity) return;
    }
    felt.set(body.handle, { fx, fy });
    const c = body.worldCom();
    // Not as impulses, because the engine would take those for speed and let things bounce off what they stick to.
    body.resetForces(false);
    body.resetTorques(false);
    body.addForce({ x: fx, y: fy }, true);
    body.addTorque(torque - (c.x - origin.x) * fy + (c.y - origin.y) * fx, true);
  }
}

/** Lets drawings of magnet ink pull and push each other, and whatever is made of steel. */
export class Magnets {
  #physics;
  #getStrokes;
  #getMovers;
  #solids;
  #felt = new Map();

  /** @param solids the ground, as { points, steel }. The list itself stays the same */
  constructor({ physics, getStrokes, getMovers = () => [], solids = [] }) {
    this.#physics = physics;
    this.#getStrokes = getStrokes;
    this.#getMovers = getMovers;
    this.#solids = solids;
  }

  /** Forget every push, once the drawings are gone. */
  reset() {
    this.#wakeOthers(new Set());
  }

  /** Every magnetic spot there is, for the artwork. */
  get spots() {
    return this.#getStrokes().flatMap((stroke) => (stroke.parts.some(({ ink }) => ink.poles) ? spotsIn(stroke) : []));
  }

  /** One fixed step, after ropes and before glue. */
  update() {
    this.#letGo();
    const magnets = this.#getStrokes().filter(({ parts }) => parts.some(({ ink }) => ink.poles)).map((stroke) => {
      const spots = spotsIn(stroke);
      return { spots, box: boxOf(spots), push: new Push(stroke.body, stroke) };
    });
    const pushes = magnets.map(({ push }) => push);
    magnets.forEach((one, i) => {
      for (const other of magnets.slice(i + 1)) if (areNear(one.box, other.box)) attract(one, other);
    });
    for (const steel of magnets.length ? this.#steel : []) {
      const near = magnets.filter(({ box }) => areNear(box, steel.box));
      if (!near.length) continue;
      const push = new Push(steel.body);
      for (const magnet of near) stickTo(steel.points, push, magnet);
      pushes.push(push);
    }
    const gravity = Math.abs(this.#physics.world.gravity.y);
    for (const push of pushes) push.apply(gravity, this.#felt);
    this.#wakeOthers(new Set(pushes.map(({ body }) => body?.handle)));
  }

  /** The engine keeps up a force until it is told to stop. Things at rest keep theirs, so that they can sleep. */
  #letGo() {
    this.#physics.world.forEachActiveRigidBody((body) => {
      if (!this.#felt.delete(body.handle)) return;
      body.resetForces(false);
      body.resetTorques(false);
    });
  }

  /** Things at rest that no magnet pushes any more. */
  #wakeOthers(pushed) {
    for (const handle of this.#felt.keys()) {
      if (pushed.has(handle)) continue;
      this.#felt.delete(handle);
      const body = this.#physics.world.getRigidBody(handle);
      body?.resetForces(true);
      body?.resetTorques(true);
    }
  }

  /** Whatever is made of steel: { points, box, body }, without a body if it can't move. */
  get #steel() {
    const still = this.#solids.filter(({ steel }) => steel).map(({ points }) => ({ points, box: boxOf(points), body: null }));
    const loose = this.#getMovers().filter(({ steel, gone }) => steel && !gone).map(({ body, outline }) => {
      const points = outline.map((p) => toWorld(body, p));
      return { points, box: boxOf(points), body };
    });
    return [...still, ...loose];
  }
}

/** Two magnets work on each other, spot by spot. */
function attract(one, other) {
  for (const a of one.spots) {
    for (const b of other.spots) {
      const [dx, dy] = [a.x - b.x, a.y - b.y];
      const d = Math.hypot(dx, dy);
      if (d >= REACH) continue;
      const force = MAGNET_FORCE * a.pole * b.pole * nearness(dx, dy) * fade(d);
      one.push.add(a, dx * force, dy * force, a.block);
      other.push.add(b, -dx * force, -dy * force, b.block);
    }
  }
}

/** Each spot of a magnet is pulled to the nearest place on the steel. */
function stickTo(outline, push, magnet) {
  for (const spot of magnet.spots) {
    const at = nearestTo(outline, spot);
    if (at.d >= REACH || at.d < 1e-3 || containsPoint(outline, spot)) continue;
    const force = steelPull(at.d - spot.width / 2) * spot.length;
    const fx = ((at.x - spot.x) / at.d) * force;
    const fy = ((at.y - spot.y) / at.d) * force;
    magnet.push.add(spot, fx, fy, spot.block);
    push.add(at, -fx, -fy);
  }
}

function nearestTo(outline, p) {
  let best = { d: Infinity };
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const d = distToSegment(p, a, b);
    if (d < best.d) best = { d, a, b };
  });
  const { a, b, d } = best;
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return { x: a.x + dx * t, y: a.y + dy * t, d };
}

function boxOf(points) {
  const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (const { x, y } of points) {
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.bottom = Math.min(box.bottom, y);
    box.top = Math.max(box.top, y);
  }
  return box;
}

const areNear = (a, b) => a.left - REACH < b.right && b.left - REACH < a.right && a.bottom - REACH < b.top && b.bottom - REACH < a.top;
