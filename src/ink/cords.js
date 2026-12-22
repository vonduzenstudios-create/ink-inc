import { BODY } from '../player/tuning.js';
import { toLocal, toWorld } from './axle.js';
import { pushes } from './band.js';
import { moveBy } from './bend.js';
import { Chain } from './chain.js';
import { cutLine, erasedFrom, gapToBrush } from './cut.js';
import { containsPoint, dist, pathLength, resample } from './geometry.js';
import { CORD_CORES } from './inks.js';
import { nearestOn, pieceAt } from './parts.js';
import { cornersOf, press, spread, tighten } from './route.js';

/*
 * Lines of the fine-tip pen. They aren't solid, but hang from what their ends are tied to. That is
 * glue on the page (glue.js), a drawing, or something in the level. They hang, swing and drape by
 * themselves (chain.js). One that was drawn straight between two ties is tight, and a trampoline to
 * whoever lands on it (band.js).
 */

const SPACING = 0.18; // metres between the points of a line
const MAX_NODES = 90;
const ROPE_STIFFNESS = 8e5; // newtons to stretch a rope to twice its length
const ELASTIC_STIFFNESS = 8e4;
const STRAIGHT = 0.07; // how far a line may stray from the shortest way and still be tight, as a share of its length,
const STRAIGHT_LEAST = 0.25; // but always this many metres
const HELD_SLACK = 1.015; // how much longer a tight line gets while the player hangs from it
const SOFTER = 1.5; // metres added to the length of elastic to work out how stiff it is, so short ones aren't walls
const TAUT = 0.88; // length of elastic at rest, compared to the distance it was stretched over
const TOO_FAR = 4; // stretched to this many times its length, elastic slips off what pulls on it

const PLAYER_BOOST = 1.35; // how much of the energy a stretched band gives back to a player who jumps,
const PLAYER_BOUNCE = 0.65; // to one who doesn't,
const THING_BOUNCE = 0.85; // and to anything else

const DRAWING_REACH = 0.12; // the same from the edge of a drawing
const GROUND_REACH = 0.12; // and from the edge of something in the level
const RETIE_REACH = 0.4; // how far a drawing may have moved when it was joined to another, or snapped
const FLOOR = 0.7; // a surface that faces up more than this is a floor
const DRAG_ALONG = 0.55; // share of its speed that a line keeps while it slides over something
const SKIN = 0.004;
const CORNER_GAP = 0.06; // metres that stretched elastic stays off a corner of the ground

/**
 * A line of the fine-tip pen. A tight one is a trampoline from above, and a rope to whoever hangs
 * from it. The player holds on to it by its distance `s` from the start.
 */
export class Cord {
  gone = false;
  wobble = null; // how elastic still swings after something left it
  wasHeld = false; // whether the player hung from it one step ago
  age = 0;

  /** @param tight the length it is pulled tight over, or 0 if it hangs slack */
  constructor({ points, ink, art, ties, tight = 0 }) {
    this.ink = ink;
    this.art = art;
    this.ties = ties;
    this.tight = tight > 0;
    const path = this.tight ? tight * HELD_SLACK : pathLength(points);
    this.route = null; // where stretched elastic runs with nothing on it: its ends, and corners of the ground
    this.path = null; // and where it runs now
    this.rest = tight * TAUT; // its length as a band with nothing pulling on it
    const count = Math.max(4, Math.min(MAX_NODES, Math.round(path / SPACING) + 1));
    this.chain = new Chain(resample(points, pathLength(points) / (count - 1)), {
      length: path,
      density: ink.density * ink.width,
      stiffness: ROPE_STIFFNESS,
    });
    this.met = new Map(); // what each straight piece of elastic has near it: { side, on }
    this.before = this.points;
  }

  get points() {
    return this.chain.nodes.map(({ x, y }) => ({ x, y }));
  }

  get length() {
    return this.chain.length;
  }

  /** This many points along it, with one on every bend if it is stretched. */
  outline(count) {
    if (this.path) return spread(this.path, count);
    return Array.from({ length: count }, (_, k) => this.pointAt((this.length * k) / (count - 1)));
  }

  /** Tied at both ends. */
  get span() {
    return Boolean(this.ties[0] && this.ties[1]);
  }

  /** Tied at both ends, and level enough to cross it hand over hand instead of climbing it. */
  get crossable() {
    const { nodes } = this.chain;
    const [a, b] = [nodes[0], nodes.at(-1)];
    return this.span && Math.abs(b.x - a.x) > Math.abs(b.y - a.y) / 3;
  }

  /** Which way along it, 1 or -1, leads down from what it hangs from. */
  get down() {
    if (!this.span) return this.ties[0] ? 1 : -1;
    const { nodes } = this.chain;
    return nodes[0].y > nodes.at(-1).y ? 1 : -1;
  }

  pointAt(s) {
    return this.#mix(s, 'x', 'y');
  }

  velocityAt(s) {
    return this.#mix(s, 'vx', 'vy');
  }

  /** The direction in which the distance along it grows. */
  tangentAt(s) {
    const { i } = this.chain.locate(s);
    const [a, b] = [this.chain.nodes[i], this.chain.nodes[i + 1]];
    const d = dist(a, b) || 1;
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  }

  #mix(s, kx, ky) {
    const { i, t } = this.chain.locate(s);
    const [a, b] = [this.chain.nodes[i], this.chain.nodes[i + 1]];
    return { x: a[kx] + (b[kx] - a[kx]) * t, y: a[ky] + (b[ky] - a[ky]) * t };
  }

  /** True while the player presses into it from above. */
  get isUnderPlayer() {
    return [...this.met.values()].some((known) => known.get('player')?.on);
  }

  /** Someone grabs it here at this speed, and it moves on with them. */
  takeOn(s, velocity) {
    const { i } = this.chain.locate(s);
    for (const node of [this.chain.nodes[i], this.chain.nodes[i + 1]]) Object.assign(node, { vx: velocity.x, vy: velocity.y });
  }

  /** What hangs on it was held back by something solid, this far from where it would have been. */
  holdBack(s, { x, y }) {
    const d = Math.hypot(x, y);
    const { i } = this.chain.locate(s);
    for (const node of [this.chain.nodes[i], this.chain.nodes[i + 1]]) {
      node.x += x;
      node.y += y;
      const into = Math.min(0, (node.vx * x + node.vy * y) / d);
      node.vx -= (into * x) / d;
      node.vy -= (into * y) / d;
    }
  }
}

export class Cords {
  list = [];
  #physics;
  #getStrokes;
  #getMovers;
  #getMotor;
  #getWeather;
  #glue;
  #solids;
  #corners; // of the ground

  /**
   * @param getStrokes gives the finished drawings
   * @param getMovers gives what can move in the level: { body, outline }
   * @param getMotor gives the player's motor, or null while they aren't there
   * @param getWeather gives the water and wind, or null
   * @param solids the ground of the level: [{ points }]
   * @param glue the Glue that lines can be tied to
   */
  constructor({ physics, getStrokes, getMovers = () => [], getMotor = () => null, getWeather = () => null, solids = [], glue = null }) {
    this.#physics = physics;
    this.#getStrokes = getStrokes;
    this.#getMovers = getMovers;
    this.#getMotor = getMotor;
    this.#getWeather = getWeather;
    this.#glue = glue;
    this.#solids = solids;
    this.#corners = cornersOf(solids, CORNER_GAP);
  }

  /** The ground has changed. Lines that were tied to ground that is gone come loose. */
  reshape(solids) {
    this.#solids = solids;
    this.#corners = cornersOf(solids, CORNER_GAP);
    for (const cord of this.list) cord.ties = cord.ties.map((tie) => this.#stillTied(tie));
  }

  /** A tie after the ground was cut: on what is now there, or null if that is gone. */
  #stillTied(tie) {
    if (!tie?.body && !tie?.ground) return tie;
    if (tie.body?.isValid() === false) return null;
    const at = this.placeOf(tie);
    if (tie.ground && this.#isOnGround(at)) return tie;
    const near = ({ body, outline }) => {
      const p = toLocal(body, at);
      return containsPoint(outline, p) || nearestOn({ points: outline, closed: true }, p).d < SKIN * 5;
    };
    const movers = this.#getMovers().filter(({ gone }) => !gone);
    const on = movers.find((mover) => mover.body.handle === tie.body?.handle && near(mover)) ?? movers.find(near);
    return on ? { body: on.body, local: toLocal(on.body, at) } : null;
  }

  #isOnGround(p) {
    return this.#solids.some(({ points }) => containsPoint(points, p) || nearestOn({ points, closed: true }, p).d < SKIN * 5);
  }

  /**
   * A drawn path with its ends moved over to the glue they snap to. The rest of it shifts along, less
   * the further it is from there, so that what was drawn straight stays straight.
   */
  snapped(points, ties) {
    if (!ties.some((tie) => tie?.snapped)) return points;
    const [a, b] = [points[0], points.at(-1)].map((p, k) => {
      if (!ties[k]?.snapped) return { x: 0, y: 0 };
      const place = this.placeOf(ties[k]);
      return { x: place.x - p.x, y: place.y - p.y };
    });
    const whole = pathLength(points) || 1;
    let along = 0;
    return points.map((p, i) => {
      if (i) along += dist(points[i - 1], p);
      const t = along / whole;
      const to = { x: p.x + a.x + (b.x - a.x) * t, y: p.y + a.y + (b.y - a.y) * t };
      const isEnd = i === 0 || i === points.length - 1;
      return !isEnd && this.#solids.some(({ points: ground }) => containsPoint(ground, to)) ? p : to;
    });
  }

  /** The colour that a line is going to have if it is let go like this. */
  coreOf(points, ties) {
    return CORD_CORES[this.#tightOver(points, ties) ? 'tight' : 'slack'];
  }

  /** The length of the shortest way between two ties if the line was drawn along that, or else 0. */
  #tightOver(points, ties) {
    if (!ties[0] || !ties[1]) return 0;
    const route = tighten(points, this.#corners);
    const length = pathLength(route);
    const room = Math.max(STRAIGHT_LEAST, STRAIGHT * length);
    return points.every((p) => nearestOn({ points: route, closed: false }, p).d < room) ? length : 0;
  }

  /** Make a finished line part of the world. */
  add({ points, ink, art, ties }) {
    const path = [...points];
    // Lines are tied to the very spot, not just near it.
    if (ties[0]) path.unshift(this.placeOf(ties[0]));
    if (ties[1]) path.push(this.placeOf(ties[1]));
    const cord = new Cord({ points: path, ink, art, ties, tight: this.#tightOver(path, ties) });
    this.list.push(cord);
    cord.art.tint(CORD_CORES[cord.tight ? 'tight' : 'slack']);
    cord.art.setShape({ points: cord.points, closed: false });
    return cord;
  }

  clear() {
    for (const cord of [...this.list]) this.remove(cord);
  }

  remove(cord) {
    cord.gone = true;
    cord.art.dispose();
    this.list = this.list.filter((c) => c !== cord);
  }

  /**
   * What a line that starts or ends at a point would be tied to, or null.
   * @param from where the line started, if this is its end
   * @param snap whether it is pulled over to glue that is close by, if it isn't on anything
   */
  tieAt(at, { width = 0.1, from = null, snap = false } = {}) {
    const near = (p) => from && dist(p, from) < 0.3; // both ends in the same place
    const stuck = this.#glue?.tieAt(at);
    if (stuck && !near(stuck.at)) return stuck;
    const tie = this.#drawingAt(at, DRAWING_REACH + width / 2);
    if (tie) return near(this.placeOf(tie)) ? null : tie;
    return this.#groundAt(at, GROUND_REACH + width / 2, from) ?? (snap ? (this.#glue?.snapAt(at, from) ?? null) : null);
  }

  #drawingAt(at, reach) {
    let best = null;
    let gap = reach;
    for (const stroke of this.#getStrokes()) {
      for (const part of stroke.parts) {
        const found = nearestOn({ points: worldPoints(stroke, part), closed: part.closed }, at);
        const d = found.d - part.ink.width / 2;
        if (d < gap) [gap, best] = [d, { stroke, part, i: found.i }];
      }
    }
    return best;
  }

  #groundAt(at, reach, from) {
    const { world, RAPIER } = this.#physics;
    const drawn = new Set(this.#getStrokes().map(({ body }) => body.handle));
    const player = this.#getMotor()?.body.handle;
    const counts = (collider) => {
      const handle = collider.parent()?.handle;
      return handle !== player && !drawn.has(handle);
    };
    const found = world.projectPoint(at, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, counts);
    if (!found) return null;
    const { x, y } = found.point;
    const d = dist(found.point, at);
    if (d > reach && !found.isInside) return null;
    if (from && dist(found.point, from) < 0.3) return null;
    // A rope that is let down to the floor should hang free, not be nailed to it.
    if (from && from.y > at.y + 0.5 && from.y - at.y > Math.abs(from.x - at.x) && (at.y - y) / (d || 1) > FLOOR) return null;
    const body = found.collider.parent();
    return body && !body.isFixed() ? { body, local: toLocal(body, { x, y }) } : { at: { x, y }, ground: this.#isOnGround({ x, y }) };
  }

  /** Where a tie is now. */
  placeOf(tie) {
    if (tie.at) return tie.at;
    if (tie.stroke) {
      const { stroke, part, i } = tie;
      const p = part.points[i];
      return toWorld(stroke.body, stroke.bend ? moveBy(stroke.bend.poseOf(part, 1, pieceAt(part, i)), p) : p);
    }
    return toWorld(tie.body, tie.local);
  }

  /** The nearest rope that hands at `at` can reach, as { cord, s, point }, or null. */
  within(at, { x: reach, up, down }) {
    let best = null;
    let least = Infinity;
    for (const cord of this.list) {
      if (!cord.ties[0] && !cord.ties[1]) continue;
      if (cord.isUnderPlayer) continue; // they bounce on it
      const { nodes, spacing } = cord.chain;
      for (let i = 0; i < nodes.length - 1; i++) {
        const [a, b] = [nodes[i], nodes[i + 1]];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const t = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        const point = { x: a.x + dx * t, y: a.y + dy * t };
        const d = dist(point, at);
        if (d >= least || Math.abs(point.x - at.x) > reach || point.y - at.y > up || at.y - point.y > down) continue;
        [least, best] = [d, { cord, s: (i + t) * spacing, point }];
      }
    }
    return best;
  }

  /** Remove every line that overlaps one of these colliders. Returns their points, for the splinters. */
  dissolve(colliders) {
    const lost = this.list.filter(({ chain }) => chain.nodes.some((p) => colliders.some((c) => c.containsPoint(p))));
    for (const cord of lost) this.remove(cord);
    return lost;
  }

  /** Square metres of these lines that correction fluid would erase with a brush (see cut.js). */
  sizeUnder(brush) {
    return this.list.reduce((sum, cord) => sum + erasedFrom(shapeOf(cord), brush), 0);
  }

  /**
   * Cut lines where a brush covers them, and untie them from ink that it erases. Call it before the
   * drawings are cut. The player stays on the piece that they hold.
   * @param makeArt gives new artwork for a line of an ink
   */
  cut(brush, makeArt) {
    for (const cord of [...this.list]) {
      cord.ties = cord.ties.map((tie) => (tie?.stroke && gapToBrush(brush, this.placeOf(tie)) < brush.width / 2 ? null : tie));
      for (const tie of cord.ties) if (tie?.stroke) tie.last = this.placeOf(tie);
      const pieces = cutLine(shapeOf(cord), brush);
      if (!pieces) continue;
      const { nodes } = cord.chain;
      const whole = pathLength(cord.points);
      const grip = this.#getMotor()?.grip;
      for (const { points, from, to } of pieces) {
        const ties = [from > 0 ? null : cord.ties[0], to < whole - 1e-6 ? null : cord.ties[1]];
        const piece = new Cord({ points, ink: cord.ink, art: makeArt(cord.ink), ties });
        // The same share of its length, which was stretched if it was tight.
        const start = (from / whole) * cord.length;
        piece.chain.setLength(((to - from) / whole) * cord.length);
        for (const node of piece.chain.nodes) {
          const { vx, vy } = nodes.reduce((a, b) => (dist(b, node) < dist(a, node) ? b : a));
          Object.assign(node, { vx, vy });
        }
        piece.art.tint(CORD_CORES.slack);
        piece.art.setShape({ points: piece.points, closed: false });
        this.list.push(piece);
        if (grip?.cord !== cord || grip.s < start || grip.s > start + piece.length) continue;
        grip.cord = piece;
        grip.s -= start;
      }
      this.remove(cord);
    }
  }

  /** One fixed step, after the player's and before the physics engine's. */
  update(dt, killY) {
    for (const stroke of this.#getStrokes()) {
      stroke.bend?.pulls.clear();
      stroke.pulls = [];
    }
    if (!this.list.length) return;
    this.things = null;
    for (const cord of [...this.list]) {
      cord.before = cord.points;
      cord.age += dt;
      this.#keepTies(cord);
      const ends = cord.ties.map((tie) => tie && this.#endOf(tie));
      cord.route = cord.tight && ends[0] && ends[1] ? this.#routeOf(cord, ends) : null;
      cord.path = null;
      // It doesn't give under someone who hangs from it, or crossing it would be like a bungee jump.
      const isHeld = this.#getMotor()?.grip?.cord === cord;
      if (cord.route && !isHeld) this.#stretch(cord, ends, dt);
      else this.#hang(cord, ends, dt);
      cord.wasHeld = isHeld;
      if (cord.chain.nodes.every(({ y }) => y < killY)) this.remove(cord);
    }
  }

  /** Drawings are taken apart and put together again when lines join them or they snap. */
  #keepTies(cord) {
    const strokes = this.#getStrokes();
    cord.ties = cord.ties.map((tie) => {
      if (!tie) return null;
      if (tie.glue) {
        // More glue brushed over the end holds it too.
        tie.glue = this.#glue.patches.filter((patch) => tie.glue.includes(patch) || patch.gapTo(tie.at) < 0);
        if (!tie.glue.length) tie = this.#drawingAt(tie.at, DRAWING_REACH);
      }
      if (tie?.stroke && (!strokes.includes(tie.stroke) || !tie.stroke.parts.includes(tie.part))) {
        const stroke = strokes.find(({ parts }) => parts.includes(tie.part));
        tie = stroke ? { ...tie, stroke } : this.#drawingAt(tie.last, RETIE_REACH);
      }
      if (tie) tie.last = this.placeOf(tie);
      return tie;
    });
  }

  /** What a tied end moves with, as Chain wants it. */
  #endOf(tie) {
    const { x, y } = tie.last;
    const body = tie.stroke?.body ?? tie.body;
    if (!body || body.isFixed()) return { x, y, vx: 0, vy: 0, gravity: { x: 0, y: 0 }, give: () => 0 };
    const v = body.linvel();
    const c = body.worldCom();
    const spin = body.angvel();
    const mass = body.mass();
    const inertia = body.principalInertia();
    const [rx, ry] = [x - c.x, y - c.y];
    return {
      x, y,
      vx: v.x - spin * ry,
      vy: v.y + spin * rx,
      gravity: this.#gravity,
      give: (nx, ny) => 1 / mass + (rx * ny - ry * nx) ** 2 / inertia,
    };
  }

  get #gravity() {
    return this.#physics.world.gravity;
  }

  /** Pull on what an end is tied to. */
  #pull({ stroke, part, i, body = stroke?.body, last }, impulse, dt) {
    if (!body) return;
    // A drawing in glue doesn't move, but the glue has to hold this too.
    if (stroke?.glue) stroke.pulls.push({ ...last, fx: impulse.x / dt, fy: impulse.y / dt });
    else if (body.isFixed()) return;
    else body.applyImpulseAtPoint(impulse, last, true);
    if (stroke?.bend) load(stroke.bend, stroke.bend.blockOf(part, pieceAt(part, i)), body, last, impulse, dt);
  }

  /** A line that isn't stretched over anything: it hangs, swings, and lies on what is under it. */
  #hang(cord, ends, dt) {
    const { chain, ink } = cord;
    const motor = this.#getMotor();
    const grip = motor?.grip?.cord === cord ? motor.grip : null;
    const weather = this.#getWeather();
    const flow = (x, y) => {
      if (!weather) return { x: 0, y: 0, thickness: 0.02, lift: 0 };
      const { x: vx, y: vy, density, wet } = weather.flowAt(x, y);
      return { x: vx, y: vy, thickness: (0.6 * density) / ink.density + 0.02, lift: wet ? density / ink.density : 0 };
    };
    cord.wobble = null;
    cord.met.clear();
    const from = cord.before;
    const given = chain.step(dt, {
      ends,
      gravity: this.#gravity,
      flow,
      load: grip && { s: grip.s, mass: BODY.mass, push: grip.push },
    });
    cord.ties.forEach((tie, k) => {
      if (!tie) return;
      this.#pull(tie, given[k], dt);
      // Only what hangs on it counts, not how tight the line is.
      const { x: gx, y: gy } = this.#gravity;
      this.#glue?.bear(tie, Math.abs(given[k].x * gx + given[k].y * gy) / Math.hypot(gx, gy) / dt);
    });
    this.#keepOut(cord, from);
    if (grip) motor.follow(cord.pointAt(grip.s), dt);
  }

  /** Stop the points of a line at solid things. */
  #keepOut(cord, from) {
    const { RAPIER, world } = this.#physics;
    const { nodes } = cord.chain;
    const skipped = new Set(cord.ties.map((tie) => (tie?.stroke?.body ?? tie?.body)?.handle));
    skipped.add(this.#getMotor()?.body.handle);
    const counts = (collider) => !skipped.has(collider.parent()?.handle);
    const ball = new RAPIER.Ball(cord.ink.width / 2);
    nodes.forEach((node, k) => {
      if ((k === 0 && cord.ties[0]) || (k === nodes.length - 1 && cord.ties[1])) return;
      const start = from[k];
      const move = { x: node.x - start.x, y: node.y - start.y };
      const length = Math.hypot(move.x, move.y);
      if (length < 1e-6) return;
      const hit = world.castShape(start, 0, move, ball, 0, 1 + SKIN / length, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, counts);
      if (!hit) return;
      const { x: nx, y: ny } = hit.normal1;
      const t = Math.max(0, hit.time_of_impact - SKIN / length);
      const rest = (1 - t) * (-move.x * ny + move.y * nx) * DRAG_ALONG; // slides on along the surface
      const out = hit.time_of_impact === 0 ? SKIN * 3 : 0; // something moved into it
      node.x = start.x + move.x * t - ny * rest + nx * out;
      node.y = start.y + move.y * t + nx * rest + ny * out;
      const along = (-node.vx * ny + node.vy * nx) * DRAG_ALONG;
      node.vx = -ny * along;
      node.vy = nx * along;
    });
  }

  /**
   * Where stretched elastic runs with nothing on it, or null if it is slack. It starts from
   * where it was, so that it stays on the same side of every ledge.
   */
  #routeOf(cord, [a, b]) {
    const last = cord.route ?? cord.chain.nodes.map(({ x, y }) => ({ x, y }));
    const route = tighten([{ x: a.x, y: a.y }, ...last, { x: b.x, y: b.y }], this.#corners);
    return pathLength(route) > cord.rest ? route : null;
  }

  /** Elastic between two ties. It pulls them together, and throws back what presses into it. */
  #stretch(cord, ends, dt) {
    const { route } = cord;
    cord.chain.setLength(pathLength(route) * HELD_SLACK); // for whoever grabs it next
    const things = this.#thingsNear(cord);
    const met = cord.met;
    cord.met = new Map();
    let before = null;
    // Each straight piece of it is pressed on by itself. One pull runs through all of them.
    const pieces = route.slice(1).map((b, i) => {
      const a = route[i];
      const gap = dist(a, b) || 1e-9;
      const normal = { x: -(b.y - a.y) / gap, y: (b.x - a.x) / gap };
      // A piece that was cut in two by a corner still knows what is on it.
      const known = met.get(i ? a : 'start') ?? new Map(before);
      cord.met.set(i ? a : 'start', known);
      before = known;
      const presses = { 1: [], [-1]: [] };
      for (const thing of things) {
        const side = this.#meet(known, thing, a, b, normal);
        if (side) for (const p of thing.points) presses[side].push({ x: p.x - normal.x * side * thing.radius, y: p.y - normal.y * side * thing.radius, thing });
      }
      const paths = [1, -1].map((side) => ({ side, path: press(a, b, side, presses[side], this.#corners) }));
      const { side, path } = pathLength(paths[1].path) > pathLength(paths[0].path) ? paths[1] : paths[0];
      return { a, b, normal, known, side: path.length > 2 ? side : 0, path };
    });

    let path = [route[0], ...pieces.flatMap((piece) => piece.path.slice(1))];
    if (pathLength(path) > cord.rest * TOO_FAR) {
      // Let whatever it is through, until it is clear of the band again.
      for (const { known } of pieces) known.clear();
      for (const piece of pieces) piece.side = 0;
      path = route;
    }
    // Pressed down hard enough, it comes off a corner that it hung under.
    path = path.filter((p, i) => !p.into || i === 0 || i === path.length - 1 || tighten([path[i - 1], p, path[i + 1]], []).length > 2);

    // An end that is tied to something light mustn't be jerked past the other in one step.
    const first = pushes(path);
    const [u, v] = [first[0], first.at(-1)];
    const ease = ends[0].give(u.x, u.y) + ends[1].give(v.x, v.y);
    // And something light that lands on it has to be slowed down over several steps, or it would
    // come off faster than it came.
    const heaviest = Math.max(0, ...path.map(({ thing }) => thing?.body.mass() ?? 0)) || Infinity;
    const stiffness = Math.min(ELASTIC_STIFFNESS / (cord.rest + SOFTER), 0.5 / (ease * dt * dt || 1e-9), (0.1 * heaviest) / dt ** 2);
    const pull = stiffness * Math.max(0, pathLength(path) - cord.rest);
    this.#pull(cord.ties[0], scaled(u, pull * dt), dt);
    this.#pull(cord.ties[1], scaled(v, pull * dt), dt);
    this.#bear(cord, [u, v], pull, this.#throw(path, first, pull, dt));
    this.#shape(cord, path, pieces, dt);
  }

  /**
   * What glue at the ends of a band has to hold: the weight on the band, and whatever hangs from
   * its other end. How tightly it is stretched doesn't count, or every band would tear itself off.
   */
  #bear(cord, ways, pull, thrown) {
    const [a, b] = cord.ties.map(({ last }) => last);
    const gap = dist(a, b) || 1;
    cord.ties.forEach((tie, k) => {
      if (!tie.glue) return;
      const far = cord.ties[1 - k];
      const hung = far.body?.isDynamic() || far.stroke?.body.isDynamic() ? pull * Math.abs(ways[k].y) : 0;
      const carried = thrown.reduce((sum, { x, y, force }) => {
        const along = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / gap ** 2));
        return sum + force * (k ? along : 1 - along);
      }, 0);
      this.#glue.bear(tie, hung + carried);
    });
  }

  /** Push back what presses into a band. Returns how hard and where: [{ x, y, force }]. */
  #throw(path, ways, pull, dt) {
    const thrown = [];
    const total = new Map();
    path.forEach(({ thing, x, y }, k) => {
      if (!thing) return; // the ground doesn't give way
      const way = ways[k];
      if (!total.has(thing)) total.set(thing, []);
      total.get(thing).push({ way, x, y });
    });
    for (const [thing, places] of total) {
      const { body, motor } = thing;
      const v = body.linvel();
      const leaving = places.reduce((sum, { way }) => sum + v.x * way.x + v.y * way.y, 0) > 0;
      let share = 1;
      if (leaving) share = !motor ? THING_BOUNCE : motor.springing ? PLAYER_BOOST : PLAYER_BOUNCE;
      // A light thing is only thrown as fast as it can be followed.
      const force = Math.min(pull * share, (body.mass() * 25) / dt / places.length);
      for (const { way, x, y } of places) {
        const impulse = scaled(way, force * dt);
        thrown.push({ x, y, force: force * Math.hypot(way.x, way.y) });
        if (motor) body.applyImpulse(impulse, true);
        else {
          body.applyImpulseAtPoint(impulse, { x, y }, true);
          if (thing.stroke?.bend) load(thing.stroke.bend, thing.blockAt({ x, y }), body, { x, y }, impulse, dt);
        }
      }
      if (!motor) continue;
      const sum = places.reduce((s, { way }) => ({ x: s.x + way.x, y: s.y + way.y }), { x: 0, y: 0 });
      const size = Math.hypot(sum.x, sum.y);
      if (size > 1e-6) motor.onBand(scaled(sum, 1 / size));
    }
    return thrown;
  }

  /** The side from which something presses into a band, or 0 if it doesn't. */
  #meet(known, { key, points, radius, motor }, a, b, normal) {
    const gap = dist(a, b);
    let low = Infinity;
    let high = -Infinity;
    for (const p of points) {
      const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / gap;
      if (along <= 0 || along >= gap) continue;
      const height = (p.x - a.x) * normal.x + (p.y - a.y) * normal.y;
      low = Math.min(low, height - radius);
      high = Math.max(high, height + radius);
    }
    if (low > high) {
      known.delete(key);
      return 0;
    }
    // It counts once it has been wholly on one side. Coming in past an end, it goes behind the band.
    if (low > 0 || high < 0) {
      known.set(key, { side: low > 0 ? 1 : -1, on: false });
      return 0;
    }
    const met = known.get(key);
    if (!met) return 0;
    // The player bounces only on top of it. They can jump up through it to get there, and a steep
    // one is there to climb.
    if (motor && normal.y * met.side < 0.5) return 0;
    if (!met.on) {
      met.on = true;
      const v = motor?.velocity;
      const speed = v ? Math.abs(v.x * normal.x + v.y * normal.y) : 0;
      if (speed > 2) motor.emit('bounce', { speed });
    }
    return met.side;
  }

  /** Everything that can press into this band, as points with a radius around them. */
  #thingsNear(cord) {
    this.things ??= [...this.#thingsNow()];
    const tied = cord.ties.map((tie) => (tie.stroke?.body ?? tie.body)?.handle);
    return this.things.filter(({ body }) => !tied.includes(body.handle));
  }

  *#thingsNow() {
    for (const stroke of this.#getStrokes()) {
      const { body, parts } = stroke;
      if (body.isFixed()) continue;
      const lines = parts.map((part) => ({ part, points: worldPoints(stroke, part) }));
      const radius = Math.max(...parts.map(({ ink }) => ink.width / 2));
      const blockAt = (at) => {
        const best = nearest(lines, ({ part, points }) => nearestOn({ points, closed: part.closed }, at).d).item;
        return stroke.bend.blockOf(best.part, pieceAt(best.part, nearestOn({ points: best.points, closed: best.part.closed }, at).i));
      };
      yield { key: stroke, stroke, body, radius, blockAt, points: lines.flatMap(({ points }) => points) };
    }
    for (const { body, outline, gone } of this.#getMovers()) {
      if (!gone && body.isDynamic()) yield { key: body.handle, body, radius: 0, points: outline.map((p) => toWorld(body, p)) };
    }
    const motor = this.#getMotor();
    if (!motor || motor.grip || !['air', 'wall', 'ground'].includes(motor.state)) return;
    const { x, y, halfWidth: w, halfHeight: h } = motor.box;
    const points = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
    yield { key: 'player', motor, body: motor.body, radius: 0, points };
  }

  /** Put the points of a band along its path. Once let go, it swings to and fro for a moment. */
  #shape(cord, path, pieces, dt) {
    const { nodes } = cord.chain;
    const pressed = pieces.find(({ side }) => side);
    if (pressed) {
      const { a, b, normal, side } = pressed;
      const deepest = Math.max(...pressed.path.map((p) => Math.abs((p.x - a.x) * normal.x + (p.y - a.y) * normal.y)));
      cord.wobble = { size: -side * Math.min(0.5, deepest), age: 0, a, b, normal };
    } else if (cord.wasHeld) {
      // It snaps straight again from wherever they pulled it.
      const offs = pieces.flatMap(({ a, b, normal }) => nodes.map((p) => {
        const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / dist(a, b) ** 2;
        return { a, b, normal, off: along > 0 && along < 1 ? (p.x - a.x) * normal.x + (p.y - a.y) * normal.y : 0 };
      }));
      const { a, b, normal, off } = offs.reduce((most, one) => (Math.abs(one.off) > Math.abs(most.off) ? one : most));
      cord.wobble = { size: Math.max(-0.5, Math.min(0.5, off)), age: 0, a, b, normal };
    } else if (cord.wobble) {
      cord.wobble.age += dt;
      if (cord.wobble.age > 1.2) cord.wobble = null;
    }
    const points = spread(path, nodes.length);
    if (!pressed && cord.wobble) {
      const { size, age, a, b, normal } = cord.wobble;
      const swing = size * Math.exp(-4.5 * age) * Math.cos(42 * age);
      const gap = dist(a, b);
      for (const p of points) {
        const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / gap ** 2;
        const off = Math.abs((p.x - a.x) * normal.x + (p.y - a.y) * normal.y);
        if (along <= 0 || along >= 1 || off > 0.05) continue; // on another piece
        p.x += normal.x * swing * Math.sin(Math.PI * along);
        p.y += normal.y * swing * Math.sin(Math.PI * along);
      }
      cord.path = points;
    } else cord.path = path;
    nodes.forEach((node, i) => {
      const { x, y } = points[i];
      Object.assign(node, { vx: (x - node.x) / dt, vy: (y - node.y) / dt, x, y });
    });
  }

  render(alpha, realDt) {
    for (const cord of this.list) {
      const { art, chain, before } = cord;
      cord.wet = cord.wet === false ? false : art.dry(realDt);
      const points = chain.nodes.map(({ x, y }, i) => ({ x: before[i].x + (x - before[i].x) * alpha, y: before[i].y + (y - before[i].y) * alpha }));
      const moved = cord.shown?.every((p, i) => dist(p, points[i]) < 0.002);
      if (moved) continue;
      cord.shown = points;
      art.setShape({ points, closed: false });
    }
  }
}

const shapeOf = ({ points, ink }) => ({ points, closed: false, width: ink.width, solid: false });

/** Count a push on a drawing as a load on the part that takes it, so that it bends and can snap. */
function load(bend, block, body, at, impulse, dt) {
  const o = body.translation();
  const fx = impulse.x / dt;
  const fy = impulse.y / dt;
  loadBend(bend, block, { fx, fy, torque: (at.x - o.x) * fy - (at.y - o.y) * fx });
}

/** The same for a force in newtons, with its torque about the body's origin. */
export function loadBend(bend, block, { fx, fy, torque }) {
  const sum = bend.pulls.get(block) ?? { fx: 0, fy: 0, torque: 0 };
  bend.pulls.set(block, { fx: sum.fx + fx, fy: sum.fy + fy, torque: sum.torque + torque });
}

const scaled = ({ x, y }, k) => ({ x: x * k, y: y * k });

function nearest(items, gap) {
  let best = null;
  for (const item of items) {
    const d = gap(item);
    if (!best || d < best.d) best = { item, d };
  }
  return best;
}

function worldPoints({ body, bend }, part) {
  return (bend?.pointsOf(part) ?? part.points).map((p) => toWorld(body, p));
}
