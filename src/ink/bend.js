import { readContacts } from './contacts.js';
import { dist } from './geometry.js';
import { stackUp } from './inks.js';
import { nearestOn, partMass, pieceAt, pieceCount } from './parts.js';

const LOAD_SMOOTHING = 0.2; // seconds, so a landing counts for more than standing, but not endlessly
const MAX_SPRING = 24; // how fast a short line springs to its bent shape, in radians per second
const SPRING_DAMPING = 1.2; // heavily damped: a bouncier line shakes itself loose from its supports
const MAX_TURN = 0.5; // radians between neighbouring pieces

// A long line sags under what it carries. Bent further than this between its two ends, in radians, it
// soon gives way. That grows with the square of the length, so short lines are dependable.
const MOST_BEND = 0.3;
const TIRES_IN = 0.04; // seconds that a line bears being bent too far
const TIRES_ON_AXLES_IN = 0.15; // the same for the frame of a car, which has to take jolts on its way
const FAR_OVER = 0.25; // bent too far by less than this share, it bears that for longer
const RESTS_IN = 0.5; // seconds that it then takes to recover
const TIRED_SAG = 1.5; // how much further it has sagged by the time it breaks, as a share of the sag

const REST_ROUNDS = 4; // how often to go over the places where a sagging line rests

const HOLD_WIDTH = 0.15; // metres. How well one spot of glue keeps a line from turning in it

const REST = { x: 0, y: 0, angle: 0 };

/** Where a point ends up when the piece it is on moves to a pose. */
export function moveBy({ x, y, angle }, p) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x + p.x * cos - p.y * sin, y: y + p.x * sin + p.y * cos };
}

/** The opposite of moveBy. */
export function moveBack({ x, y, angle }, p) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: (p.x - x) * cos + (p.y - y) * sin, y: (p.y - y) * cos - (p.x - x) * sin };
}

/**
 * Makes one rigid body behave like a bendy drawing.
 *
 * Each step it reads the forces on the drawing from the physics engine, works out how hard
 * they bend it at every point (the bending moment, as for a real beam), and curves the
 * body's colliders to match. A chain of jointed pieces would be simpler, but it sags and
 * stretches when something as heavy as the player stands on something this light.
 *
 * A drawing bends at a hinge between two pieces if cutting it there would part it in two.
 * Anything else, such as a closed shape or a frame held up by struts, is braced and stays
 * rigid. That leaves rigid blocks that branch out from each other like a tree.
 */
export class Bend {
  /** @param colliders the colliders of each piece of a part: a Map from part to arrays */
  constructor({ world }, body, { parts, welds }, colliders) {
    this.world = world;
    this.body = body;
    this.parts = parts;
    this.spots = []; // places on the ink that move along as it bends: { x, y, rest, block }
    this.axles = []; // the spots where wheels hold the drawing up
    this.contacts = []; // forces on it in the last step
    this.isCarrying = false; // whether anything loose, such as the player or a crate, pushed on it
    this.load = 0; // how far its load bends it, where 1 is as far as it can take for long
    this.tired = 0; // how close it is to giving way under that, from 0 to 1
    this.loads = new Map(); // what water and wind do to each block: { fx, fy, torque }, set from outside
    this.pulls = new Map(); // the same for ropes and elastic that are tied to it

    // Where glue holds the drawing to the page, or null: { block, rest, x, y, angle, weight }, with
    // the place and angle that it keeps. And what glue and axles do to it then, like contacts.
    this.anchors = null;
    this.reactions = [];

    this.first = new Map(); // the number of each part's first piece
    let count = 0;
    for (const part of parts) {
      this.first.set(part, count);
      count += pieceCount(part);
    }
    this.#buildBlocks(count, welds);
    this.updateMass();
    this.colliders = parts.flatMap((part) =>
      colliders.get(part).flatMap((list, i) => {
        const block = this.blockOf(part, i);
        return list.map((collider) => ({
          collider,
          block,
          rest: { ...collider.translationWrtParent(), angle: collider.rotationWrtParent() },
        }));
      }),
    );
    this.#chooseSpring();
  }

  #piece(part, i) {
    return this.first.get(part) + i;
  }

  /** The number of the rigid block that a piece of a part belongs to. */
  blockOf(part, i) {
    return this.blockOfPiece[this.#piece(part, i)];
  }

  #buildBlocks(count, welds) {
    const parent = Array.from({ length: count }, (_, i) => i);
    const root = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    const join = (i, j) => (parent[root(i)] = root(j));

    let hinges = this.parts.flatMap((part) =>
      Array.from({ length: pieceCount(part) - 1 }, (_, k) => {
        const [a, at, b] = part.points.slice(k, k + 3);
        const { stiffness, strength } = part.ink;
        const from = this.#piece(part, k);
        return { part, point: k + 1, from, to: from + 1, at, spacing: (dist(a, at) + dist(at, b)) / 2, stiffness, strength };
      }),
    );
    for (const { a, b, pairs } of welds) {
      for (const [i, j] of pairs) join(this.#piece(a, pieceAt(a, i)), this.#piece(b, pieceAt(b, j)));
    }
    for (const { a, b, pairs } of topFirst(welds.filter(({ over }) => over))) {
      // Drawing along a line makes that line stronger, instead of bracing it. In a stack, each line
      // hands its strength and what was drawn over it to one line below, so that all of them count.
      const ends = pairs.map(([, j]) => j);
      const [low, high] = [Math.min(...ends), Math.max(...ends)];
      const [start, end] = [pairs[0][0], pairs.at(-1)[0]];
      const isHanded = ({ part, point }) => part === a && point > start && point <= end;
      const handed = new Map(hinges.filter(isHanded).map((hinge) => [hinge.point, hinge]));
      hinges = hinges.filter((hinge) => !isHanded(hinge));
      // Where a shaky line strays off the one below for a moment, it still moves along with it.
      pairs.slice(1).forEach(([i], k) => {
        for (let p = pairs[k][0]; p < i; p++) join(this.#piece(a, pieceAt(a, p)), this.#piece(a, pieceAt(a, pairs[k][0])));
      });
      for (const hinge of hinges) {
        if (hinge.part !== b || hinge.point <= low || hinge.point >= high) continue;
        const [i] = pairs.reduce((x, y) => (Math.abs(y[1] - hinge.point) < Math.abs(x[1] - hinge.point) ? y : x));
        const above = handed.get(i) ?? handed.get(i + 1);
        if (!above) continue;
        hinge.stiffness = stackUp([hinge.stiffness, above.stiffness]);
        hinge.strength += above.strength;
        hinge.over = [...(hinge.over ?? []), above.part, ...(above.over ?? [])];
      }
    }

    const bending = findBridges(hinges, count, root);
    for (const hinge of hinges) if (!bending.has(hinge)) join(hinge.from, hinge.to);

    const numbers = new Map();
    this.blockOfPiece = parent.map((_, i) => {
      const r = root(i);
      if (!numbers.has(r)) numbers.set(r, numbers.size);
      return numbers.get(r);
    });
    this.blocks = Array.from(numbers, () => ({ now: { ...REST }, before: { ...REST }, up: null, links: [] }));
    for (const hinge of bending) {
      const from = this.blocks[this.blockOfPiece[hinge.from]];
      const to = this.blocks[this.blockOfPiece[hinge.to]];
      from.links.push({ hinge, block: to });
      to.links.push({ hinge, block: from });
    }
    // List the blocks from the first one outward, each with the hinge that leads back.
    this.order = [this.blocks[0]];
    for (const block of this.order) {
      for (const { hinge, block: next } of block.links) {
        if (hinge === block.up) continue;
        Object.assign(next, { up: hinge, base: block });
        this.order.push(next);
      }
    }
    this.hinges = [...bending];
    for (const hinge of this.hinges) Object.assign(hinge, { turn: 0, rate: 0, moment: 0 });
  }

  /** Call when a part got heavier. */
  updateMass() {
    for (const block of this.blocks) Object.assign(block, { mass: 0, inertia: 0, centre: { x: 0, y: 0 }, list: [] });
    for (const part of this.parts) {
      const whole = partMass(part);
      if (part.closed) {
        this.blocks[this.blockOf(part, 0)].list.push(whole);
        continue;
      }
      const lengths = part.points.slice(1).map((p, i) => dist(p, part.points[i]));
      const total = lengths.reduce((a, b) => a + b, 0);
      lengths.forEach((length, i) => {
        const [p, q] = [part.points[i], part.points[i + 1]];
        const mass = (whole.area * length) / total;
        const centre = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        this.blocks[this.blockOf(part, i)].list.push({ area: mass, centre, inertia: (mass * length * length) / 12 });
      });
    }
    for (const block of this.blocks) {
      const mass = block.list.reduce((s, p) => s + p.area, 0);
      const centre = weighted(block.list, mass);
      const inertia = block.list.reduce((s, p) => s + p.inertia + p.area * dist(p.centre, centre) ** 2, 0);
      Object.assign(block, { mass, centre, inertia, list: null });
    }
    this.mass = this.blocks.reduce((s, b) => s + b.mass, 0);
    this.centre = weighted(this.blocks.map((b) => ({ area: b.mass, centre: b.centre })), this.mass);
    this.weight = this.mass * Math.hypot(this.world.gravity.x, this.world.gravity.y);
  }

  #chooseSpring() {
    // The longest way through the drawing, from hinge to hinge.
    const furthest = (from) => {
      const reach = new Map([[from, 0]]);
      const list = [from];
      for (const block of list) {
        for (const { hinge, block: next } of block.links) {
          if (reach.has(next)) continue;
          reach.set(next, reach.get(block) + hinge.spacing);
          list.push(next);
        }
      }
      return list.map((block) => [block, reach.get(block)]).reduce((a, b) => (b[1] > a[1] ? b : a));
    };
    const length = Math.max(0.1, furthest(furthest(this.blocks[0])[0])[1]);
    const stiffness = Math.min(...this.hinges.map((h) => h.stiffness));
    // How fast a real beam of this length and weight would swing. A quicker spring in a long line
    // fights the supports it rests on, and shakes itself to pieces.
    const beam = (Math.PI / length) ** 2 * Math.sqrt((stiffness * length) / this.mass);
    this.spring = Math.min(MAX_SPRING, beam);
  }

  /** How close a part, or a line it was drawn over, is to snapping, from 0 to 1. */
  strainOf(part) {
    let most = 0;
    for (const h of this.hinges) {
      if (h.part !== part && !h.over?.includes(part)) continue;
      const share = curveOf(h) / (this.sharpest || 1);
      most = Math.max(most, Math.abs(h.moment) / h.strength, share * this.load);
    }
    return most;
  }

  /** Where a part is now, or between the last two steps, compared to its place at rest. */
  poseOf(part, alpha = 1, piece = 0) {
    const { before, now } = this.blocks[this.blockOf(part, piece)];
    const mix = (key) => before[key] + (now[key] - before[key]) * alpha;
    return { x: mix('x'), y: mix('y'), angle: mix('angle') };
  }

  /** The points of a part as it is bent now, or between the last two steps. */
  pointsOf(part, alpha = 1) {
    return part.points.map((p, i) => moveBy(this.poseOf(part, alpha, pieceAt(part, i)), p));
  }

  /** Tells which side of a hinge a piece is on. */
  sidesOf(hinge) {
    const far = new Set();
    for (const block of this.order) if (block.up && (block.up === hinge || far.has(block.base))) far.add(block);
    return (part, piece) => far.has(this.blocks[this.blockOf(part, piece)]);
  }

  /** A spot on the ink nearest to a point of the body. Its x and y change as the drawing bends. */
  follow({ x, y }) {
    let nearest = { d: Infinity };
    for (const part of this.parts) {
      const { d, i } = nearestOn({ points: this.pointsOf(part), closed: part.closed }, { x, y });
      if (d < nearest.d) nearest = { d, block: this.blockOf(part, pieceAt(part, i)) };
    }
    const { block } = nearest;
    const spot = { x, y, rest: moveBack(this.blocks[block].now, { x, y }), block };
    this.spots.push(spot);
    return spot;
  }

  /** Stop following a spot, which no longer holds the drawing up. */
  release(spot) {
    this.spots = this.spots.filter((s) => s !== spot);
    this.axles = this.axles.filter((s) => s !== spot);
  }

  /**
   * Call after each physics step.
   * Returns { changed, snapped } where snapped is the hinge where the drawing broke, or null.
   */
  update(dt) {
    for (const block of this.blocks) block.before = { ...block.now };
    if (!this.anchors && this.body.isSleeping()) return { changed: false, snapped: null };
    this.#readForces(dt);
    if (this.anchors) this.contacts.push(...this.reactions);
    else this.#addAxleForces();
    this.#updateMoments(dt);

    this.#tire(dt);
    let worst = 1;
    let snapped = null;
    let motion = 0;
    for (const h of this.hinges) {
      const strain = Math.abs(h.moment) / h.strength;
      if (strain > worst) [worst, snapped] = [strain, h];
      const goal = clamp(((h.moment * h.spacing) / h.stiffness) * (1 + TIRED_SAG * this.tired), MAX_TURN);
      const pull = this.spring * this.spring * (goal - h.turn) - 2 * SPRING_DAMPING * this.spring * h.rate;
      h.rate += pull * dt;
    }
    if (this.tired >= 1) snapped ??= this.hinges.reduce((a, b) => (curveOf(b) > curveOf(a) ? b : a));
    this.#restOnGround();
    for (const h of this.hinges) {
      h.turn += h.rate * dt;
      motion = Math.max(motion, Math.abs(h.rate));
    }
    if (snapped || motion < 1e-3) return { changed: false, snapped };
    this.#shape();
    if (this.anchors) this.#stayInGlue();
    else this.#stayOnSupports();
    for (const spot of this.spots) Object.assign(spot, moveBy(this.blocks[spot.block].now, spot.rest));
    this.#placeColliders();
    return { changed: true, snapped: null };
  }

  /** Get tired of being bent too far. However long a line is, its own weight alone never breaks it. */
  #tire(dt) {
    const angles = new Map([[this.order[0], 0]]);
    let [low, high] = [0, 0];
    for (const block of this.order.slice(1)) {
      const { moment, spacing, stiffness } = block.up;
      const angle = angles.get(block.base) + (moment * spacing) / stiffness;
      angles.set(block, angle);
      low = Math.min(low, angle);
      high = Math.max(high, angle);
    }
    this.sharpest = Math.max(...this.hinges.map(curveOf));
    this.load = (high - low) / MOST_BEND;
    const isLoaded = this.isCarrying || this.pulls.size > 0 || this.loads.size > 0;
    const over = isLoaded ? Math.min(1, (this.load - 1) / FAR_OVER) : 0;
    const bears = this.axles.length ? TIRES_ON_AXLES_IN : TIRES_IN;
    this.tired = Math.max(0, this.tired + (over > 0 ? (over * dt) / bears : -dt / RESTS_IN));
  }

  /** Contact forces, in the body's own frame. */
  #readForces(dt) {
    this.contacts = [];
    this.isCarrying = false;
    const pose = { ...this.body.translation(), angle: this.body.rotation() };
    const cos = Math.cos(pose.angle);
    const sin = Math.sin(pose.angle);
    for (const { collider: mine, block } of this.colliders) {
      readContacts(this.world, mine, dt, (at, fx, fy, other) => {
        if (other.parent()?.isDynamic()) this.isCarrying = true;
        this.contacts.push({ block, ...moveBack(pose, at), fx: fx * cos + fy * sin, fy: fy * cos - fx * sin });
      });
    }
  }

  /**
   * The engine doesn't report the forces in joints. Work out what the axles must carry
   * to hold up the drawing and whatever rests on it, as if it were standing still.
   */
  #addAxleForces() {
    if (!this.axles.length) return;
    const angle = this.body.rotation();
    const up = { x: Math.sin(angle), y: Math.cos(angle) };
    const along = (p) => (p.x - this.centre.x) * up.y - (p.y - this.centre.y) * up.x; // horizontal distance
    let load = this.weight;
    let turning = 0;
    for (const { fx, fy, torque } of this.#ownLoads()) {
      load -= fx * up.x + fy * up.y;
      turning -= torque;
    }
    for (const contact of this.contacts) {
      const lift = contact.fx * up.x + contact.fy * up.y;
      load -= lift;
      turning -= lift * along(contact);
    }
    const [a, b] = [this.axles[0], this.axles.at(-1)];
    const gap = along(b) - along(a);
    const onB = Math.abs(gap) < 0.1 ? 0 : (turning - load * along(a)) / gap;
    for (const [axle, force] of [[a, load - onB], [b, onB]]) {
      this.contacts.push({ ...axle, axle, fx: force * up.x, fy: force * up.y });
    }
  }

  /**
   * Wheels hold their axles in place, so a line between them can sag no further once its middle
   * rests on something. Without this it would push itself off the ground and make the car hop.
   */
  #restOnGround() {
    if (this.anchors || this.axles.length < 2) return;
    const angle = this.body.rotation();
    const up = { x: Math.sin(angle), y: Math.cos(angle) };
    const along = (p) => p.x * up.y - p.y * up.x;
    /** How fast a point rises for each unit of a hinge's rate, times a share, added to `sums`. */
    const addRise = (sums, p, share) => {
      for (let block = this.blocks[p.block]; block.up; block = block.base) {
        const { up: hinge, base } = block;
        sums.set(hinge, (sums.get(hinge) ?? 0) + share * (along(p) - along(moveBy(base.now, hinge.at))));
      }
    };
    const [a, b] = [this.axles[0], this.axles.at(-1)];
    const gap = along(b) - along(a);
    if (Math.abs(gap) < 0.1) return;
    const held = this.contacts
      .filter((c) => !c.axle && c.fx * up.x + c.fy * up.y > 0)
      .map((c) => {
        const t = (along(c) - along(a)) / gap;
        const rises = new Map();
        addRise(rises, c, 1);
        addRise(rises, a, t - 1);
        addRise(rises, b, -t);
        const list = Array.from(rises, ([hinge, rise]) => ({ hinge, rise, give: (rise * hinge.spacing) / hinge.stiffness }));
        return { list, total: list.reduce((sum, { rise, give }) => sum + rise * give, 0) };
      })
      .filter(({ total }) => total > 0);
    for (let round = 0; round < REST_ROUNDS; round++) {
      for (const { list, total } of held) {
        const speed = list.reduce((sum, { hinge, rise }) => sum + rise * hinge.rate, 0);
        if (speed < 0) for (const { hinge, give } of list) hinge.rate -= (give * speed) / total;
      }
    }
  }

  /** The loads from outside, turned into the body's own frame, with torques about its balance point. */
  #ownLoads() {
    const angle = this.body.rotation();
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return Array.from([...this.loads, ...this.pulls], ([block, load]) => {
      const fx = load.fx * cos + load.fy * sin;
      const fy = load.fy * cos - load.fx * sin;
      return { block, fx, fy, torque: load.torque - (this.centre.x * fy - this.centre.y * fx) };
    });
  }

  /** Bending moment at each hinge, from the contacts and the drawing's own inertia. */
  #updateMoments(dt) {
    const { centre, mass } = this;
    for (const block of this.blocks) {
      block.at = moveBy(block.now, block.centre);
      block.fx = block.fy = block.torque = 0; // about the balance point of the whole drawing
    }
    let fx = 0;
    let fy = 0;
    let torque = 0;
    for (const c of [...this.contacts, ...this.#ownLoads()]) {
      const block = this.blocks[c.block];
      const t = c.torque ?? (c.x - centre.x) * c.fy - (c.y - centre.y) * c.fx;
      block.fx += c.fx;
      block.fy += c.fy;
      block.torque += t;
      fx += c.fx;
      fy += c.fy;
      torque += t;
    }
    // Gravity pulls every part equally, so it cancels against free fall and only the
    // contact forces count. What they accelerate has to be carried through the line.
    const inertia = this.blocks.reduce((s, b) => s + b.inertia + b.mass * dist(b.at, centre) ** 2, 0);
    const spin = torque / inertia;
    for (const block of this.blocks) {
      const x = block.at.x - centre.x;
      const y = block.at.y - centre.y;
      const qx = -block.mass * (fx / mass - spin * y);
      const qy = -block.mass * (fy / mass + spin * x);
      block.fx += qx;
      block.fy += qy;
      block.torque += x * qy - y * qx - block.inertia * spin;
    }
    const blend = 1 - Math.exp(-dt / LOAD_SMOOTHING);
    // From the tips inward, add up everything beyond each hinge.
    for (let i = this.order.length - 1; i > 0; i--) {
      const { up, base, now, ...block } = this.order[i];
      const at = moveBy(now, up.at);
      const moment = block.torque - ((at.x - centre.x) * block.fy - (at.y - centre.y) * block.fx);
      up.moment += (moment - up.moment) * blend;
      base.fx += block.fx;
      base.fy += block.fy;
      base.torque += block.torque;
    }
  }

  /** Place every block from the angles of the hinges, keeping the centre and overall direction. */
  #shape() {
    const { centre, mass } = this;
    for (const block of this.order) {
      if (!block.up) {
        block.now = { ...REST };
        continue;
      }
      const { at, turn } = block.up;
      const angle = block.base.now.angle + turn;
      const hinge = moveBy(block.base.now, at);
      const offset = moveBy({ x: 0, y: 0, angle }, at);
      block.now = { x: hinge.x - offset.x, y: hinge.y - offset.y, angle };
    }
    for (const block of this.blocks) block.at = moveBy(block.now, block.centre);
    const middle = weighted(this.blocks.map((b) => ({ area: b.mass, centre: b.at })), mass);
    let dot = 0;
    let cross = 0;
    for (const { at, centre: rest, mass: m, inertia, now } of this.blocks) {
      const [px, py] = [at.x - middle.x, at.y - middle.y];
      const [rx, ry] = [rest.x - centre.x, rest.y - centre.y];
      dot += m * (px * rx + py * ry) + inertia * Math.cos(now.angle);
      cross += m * (px * ry - py * rx) - inertia * Math.sin(now.angle);
    }
    const angle = Math.atan2(cross, dot);
    const offset = moveBy({ x: 0, y: 0, angle }, middle);
    const fix = { x: centre.x - offset.x, y: centre.y - offset.y, angle };
    for (const block of this.blocks) block.now = { ...moveBy(fix, block.now), angle: block.now.angle + angle };
  }

  /**
   * Bending moves the ends as well as the middle. Shift the body so that the points holding
   * it up stay where they are, or it would keep hopping off its supports and skid away.
   */
  #stayOnSupports() {
    const angle = this.body.rotation();
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    let total = 0;
    let dx = 0;
    let dy = 0;
    for (const { block, x, y, fx, fy } of this.contacts) {
      const lift = fx * sin + fy * cos;
      if (lift <= 0) continue;
      const { before, now } = this.blocks[block];
      const to = moveBy(now, moveBack(before, { x, y }));
      total += lift;
      dx += lift * (to.x - x);
      dy += lift * (to.y - y);
    }
    if (!total) return;
    const { x, y } = moveBy({ ...this.body.translation(), angle }, { x: -dx / total, y: -dy / total });
    this.body.setTranslation({ x, y }, true);
  }

  /** Move the body so that the places in glue stay where they are, facing the same way. */
  #stayInGlue() {
    const held = this.anchors.map((a) => ({ ...a, now: this.blocks[a.block].now, at: moveBy(this.blocks[a.block].now, a.rest) }));
    const total = held.reduce((sum, { weight }) => sum + weight, 0);
    const mean = (of) => held.reduce((s, h) => ({ x: s.x + (h.weight * of(h).x) / total, y: s.y + (h.weight * of(h).y) / total }), { x: 0, y: 0 });
    const from = mean(({ at }) => at);
    const to = mean((h) => h);
    let dot = 0;
    let cross = 0;
    for (const { at, x, y, angle, now, weight } of held) {
      const [px, py, qx, qy] = [at.x - from.x, at.y - from.y, x - to.x, y - to.y];
      dot += weight * (px * qx + py * qy + HOLD_WIDTH ** 2 * Math.cos(angle - now.angle));
      cross += weight * (px * qy - py * qx + HOLD_WIDTH ** 2 * Math.sin(angle - now.angle));
    }
    const angle = Math.atan2(cross, dot);
    const { x, y } = moveBy({ x: 0, y: 0, angle }, from);
    this.body.setTranslation({ x: to.x - x, y: to.y - y }, true);
    this.body.setRotation(angle, true);
  }

  #placeColliders() {
    for (const { collider, block, rest } of this.colliders) {
      const { now } = this.blocks[block];
      collider.setTranslationWrtParent(moveBy(now, rest));
      collider.setRotationWrtParent(rest.angle + now.angle);
    }
  }
}

/** How sharply the load bends the drawing at a hinge. */
const curveOf = ({ moment, stiffness }) => Math.abs(moment) / stiffness;

/** Welds in an order where every line comes before the ones that it was drawn over. */
function topFirst(welds) {
  const left = [...welds];
  const sorted = [];
  while (left.length) {
    const top = left.findIndex(({ a }) => !left.some(({ b }) => b === a));
    sorted.push(...left.splice(Math.max(0, top), 1));
  }
  return sorted;
}

/** The hinges that hold two halves together on their own, so that cutting one parts the drawing. */
function findBridges(hinges, count, root) {
  const links = Array.from({ length: count }, () => []);
  for (const hinge of hinges) {
    const [a, b] = [root(hinge.from), root(hinge.to)];
    if (a === b) continue;
    links[a].push({ hinge, to: b });
    links[b].push({ hinge, to: a });
  }
  const bridges = new Set();
  const seen = new Array(count).fill(-1); // when each piece was first reached
  const low = new Array(count).fill(0); // the earliest piece that can be reached another way
  let time = 0;
  // Walks along every line with its own stack, because a long drawing has too many pieces to recurse.
  const start = root(0);
  const stack = [{ at: start, via: null, next: 0 }];
  seen[start] = low[start] = time++;
  while (stack.length) {
    const step = stack.at(-1);
    const link = links[step.at][step.next++];
    if (!link) {
      stack.pop();
      const back = stack.at(-1);
      if (!back) break;
      low[back.at] = Math.min(low[back.at], low[step.at]);
      if (low[step.at] > seen[back.at]) bridges.add(step.via);
    } else if (link.hinge !== step.via) {
      if (seen[link.to] < 0) {
        seen[link.to] = low[link.to] = time++;
        stack.push({ at: link.to, via: link.hinge, next: 0 });
      } else low[step.at] = Math.min(low[step.at], seen[link.to]);
    }
  }
  return bridges;
}

function weighted(list, total) {
  const sum = (key) => list.reduce((s, p) => s + p.area * p.centre[key], 0) / total;
  return { x: sum('x'), y: sum('y') };
}

const clamp = (v, limit) => Math.min(limit, Math.max(-limit, v));
