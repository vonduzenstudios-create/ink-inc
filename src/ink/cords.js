import { BODY } from '../player/tuning.js';
import { toLocal, toWorld } from './axle.js';
import { pushes } from './band.js';
import { moveBy } from './bend.js';
import { Chain } from './chain.js';
import { cutLine, erasedFrom, gapToBrush } from './cut.js';
import { containsPoint, dist, pathLength, resample } from './geometry.js';
import { CORD_CORES } from './inks.js';
import { nearestOn, pieceAt } from './parts.js';
import { haul } from './pulley.js';
import { cornersOf, cutOff, press, spread, tighten } from './route.js';

/*
 * Lines of the fine-tip pen. They aren't solid, but hang from what their ends are tied to. That is
 * glue on the page (glue.js), a drawing, or something in the level. They hang, swing and drape by
 * themselves (chain.js). One that was drawn straight between two ties is tight, and a trampoline to
 * whoever lands on it (band.js).
 *
 * A line that starts or ends at the loose end of another makes that one longer, and what is drawn
 * over a hanging line hangs from it. Over a corner of the ground it slides like over a pulley, once both of
 * its ends are tied or the player hangs from it. Until then it stays where it was drawn.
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

const DRAWING_REACH = 0.12; // metres from the edge of a drawing in which a line is tied to it
const GROUND_REACH = 0.12; // the same for something in the level
const SNAP_THING = 0.45; // and in which the end of a line is pulled over to something that can move,
const SNAP_GROUND = 0.25; // or to the ground
const END_REACH = 0.45; // and to the loose end of another line. A drawing this close hangs from it
const KNOT_REACH = 0.08; // from the edge of a line to that of a drawing over it that is then tied to it
const SHORT_TAIL = 0.35; // metres of line past a knot that are too short to leave hanging
const PULLEY_DRAG = 70; // newtons that hold back what a rope pulls over corners at one metre per second. It grows with the square of the speed
const TAUT_SHARE = 0.985; // a rope over a corner slides like in a pulley (see haul) once it is this much of its length,
const GIVEN_SLACK = 1.03; // how much longer than drawn a rope is that was drawn straight to something loose
const LIMP_SHARE = 0.95; // until it is slacker than this
const GUIDED = 50; // newtons that keep a rope around a corner by themselves,
const CORNER_ROOM = 0.15; // for this many metres
const CALM_BENT = 1.5; // how quickly a rope over a corner comes to rest, per second (see Chain)
const CALM_SWING = 0.9; // the same for what hangs from one
const RETIE_REACH = 0.4; // how far a drawing may have moved when it was joined to another, or snapped
const FLOOR = 0.7; // a surface that faces up more than this is a floor
const DRAG_ALONG = 0.55; // share of its speed that a line keeps while it slides over something
const SOLID_GAP = 0.07; // metres from something solid to the end of a line that snaps to it, before it is tied
const SKIN = 0.004;
const CORNER_GAP = 0.06; // metres that stretched elastic stays off a corner of the ground

/**
 * A line of the fine-tip pen. A tight one is a trampoline from above, and a rope to whoever hangs
 * from it. The player holds on to it by its distance `s` from the start.
 */
export class Cord {
  gone = false;
  wobble = null; // how elastic still swings after something left it
  bends = new Set(); // the corners of the ground that it runs around
  slide = null; // how fast it runs over them from its start to its end, while it is pulled tight
  letGo = false; // whether it was cut, or what it was tied to is gone, so that a loose end runs back over the corners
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

  /** Whether it hangs over a corner of the ground. */
  get isBent() {
    return this.bends.size > 0;
  }

  /** Which of its ends, 0 or 1, are tied to nothing. */
  get looseEnds() {
    return [0, 1].filter((k) => !this.ties[k]);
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
    for (const cord of this.list) {
      cord.ties = cord.ties.map((tie) => this.#stillTied(tie));
      // It no longer runs around corners that are gone.
      cord.route = cord.route?.map((p) => (p.into ? (this.#corners.find((c) => dist(c, p) < 1e-6) ?? { x: p.x, y: p.y }) : p)) ?? null;
    }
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
   * A drawn path with its ends moved over to what they snap to. The rest of it shifts along, less
   * the further it is from there, so that what was drawn straight stays straight.
   */
  snapped(points, ties) {
    if (!ties.some((tie) => tie?.snapped)) return points;
    const [a, b] = [points[0], points.at(-1)].map((p, k) => {
      if (!ties[k]?.snapped) return { x: 0, y: 0 };
      const place = this.placeOf(ties[k]);
      // Up to something solid, not into it.
      const share = ties[k].glue || ties[k].rope ? 1 : Math.max(0, 1 - SOLID_GAP / (dist(place, p) || 1));
      return { x: (place.x - p.x) * share, y: (place.y - p.y) * share };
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
    const whole = this.#joined(points, ties);
    return CORD_CORES[this.#tightOver(whole.points, whole.ties) ? 'tight' : 'slack'];
  }

  /**
   * A drawn path with the lines that it goes on from: those that it is tied to by their loose ends.
   * @returns the whole path, what that is tied to, its length, and the lines in it as
   *   { cord, from, backward }, where `from` is how far along the path each starts
   */
  #joined(points, ties) {
    // Lines are tied to the very spot, not just near it.
    const path = [...points];
    if (ties[0] && !ties[0].rope) path.unshift(this.placeOf(ties[0]));
    if (ties[1] && !ties[1].rope) path.push(this.placeOf(ties[1]));
    const whole = { points: path, ties: ties.map((tie) => (tie?.rope ? null : tie)), length: pathLength(path), cords: [] };
    const [before, after] = ties.map((tie) => (tie?.rope && this.list.includes(tie.rope) ? tie : null));
    if (before) {
      const { rope: cord, end } = before;
      const backward = end === 0;
      const old = backward ? cord.points.reverse() : cord.points;
      whole.length += cord.length + dist(old.at(-1), whole.points[0]);
      whole.points = [...old, ...whole.points];
      whole.ties[0] = cord.ties[1 - end];
      whole.cords.push({ cord, from: 0, backward });
    }
    if (after && after.rope !== before?.rope) {
      const { rope: cord, end } = after;
      const backward = end === 1;
      const old = backward ? cord.points.reverse() : cord.points;
      whole.length += dist(whole.points.at(-1), old[0]);
      whole.cords.push({ cord, from: whole.length, backward });
      whole.length += cord.length;
      whole.points = [...whole.points, ...old];
      whole.ties[1] = cord.ties[1 - end];
    }
    return whole;
  }

  /** The length of the shortest way between two ties if the line was drawn along that, or else 0. */
  #tightOver(points, ties) {
    if (!ties[0] || !ties[1] || !this.#canStretch(ties)) return 0;
    const route = tighten(points, this.#corners);
    const length = pathLength(route);
    const room = Math.max(STRAIGHT_LEAST, STRAIGHT * length);
    return points.every((p) => nearestOn({ points: route, closed: false }, p).d < room) ? length : 0;
  }

  /** Make a finished line part of the world. */
  add({ points, ink, art, ties }) {
    const whole = this.#joined(points, ties);
    const tight = this.#tightOver(whole.points, whole.ties);
    const cord = new Cord({ points: whole.points, ink, art, ties: whole.ties, tight });
    if (!cord.tight) cord.chain.setLength(whole.length);
    // Drawn dead straight to something loose it gets a little slack, or its own weight would yank at that.
    if (cord.span && !cord.tight && dist(cord.points[0], cord.points.at(-1)) > cord.length * TAUT_SHARE) cord.chain.setLength(cord.length * GIVEN_SLACK);
    const grip = this.#getMotor()?.grip;
    for (const { cord: old, from, backward } of whole.cords) {
      const s = grip?.cord === old ? grip.s : null;
      this.#moveLike(cord, old);
      this.remove(old);
      if (s !== null) Object.assign(grip, { cord, s: from + (backward ? old.length - s : s) });
    }
    this.#show(cord);
    return cord;
  }

  #show(cord) {
    this.list.push(cord);
    cord.art.tint(CORD_CORES[cord.tight ? 'tight' : 'slack']);
    cord.art.setShape({ points: cord.points, closed: false });
  }

  /** The points of a new line go on moving like those of the one that it was made from. */
  #moveLike(cord, old) {
    for (const node of cord.chain.nodes) {
      const { vx, vy, x, y } = old.chain.nodes.reduce((a, b) => (dist(b, node) < dist(a, node) ? b : a));
      if (dist({ x, y }, node) < old.chain.spacing * 2) Object.assign(node, { vx, vy });
    }
  }

  /**
   * Hang a new part of a drawing on the slack lines that it was drawn over, or right beside the loose
   * end of. Where it was drawn over the middle of a line, the rest of that goes on hanging from it.
   * @param makeArt gives new artwork for a line of an ink
   * @returns the places where it was tied
   */
  hangOn(stroke, part, makeArt) {
    const shape = { points: worldPoints(stroke, part), closed: part.closed };
    const knots = [];
    for (const cord of [...this.list]) {
      if (cord.tight || cord.ties.some((tie) => tie?.stroke && (tie.stroke === stroke || stroke.parts.includes(tie.part)))) continue;
      const s = this.#knotOf(cord, shape, part.ink);
      if (s === null) continue;
      const at = cord.pointAt(s);
      const { i } = nearestOn(shape, at);
      const tie = { stroke, part, i };
      const place = (tie.last = this.placeOf(tie));
      knots.push(place);
      const { points, length } = cord;
      const along = (k) => (k * length) / (points.length - 1);
      const gap = dist(at, place);
      const pieces = [];
      if (s > 0) pieces.push({ points: [...points.filter((_, k) => along(k) < s - 0.01), at, place], ties: [cord.ties[0], tie], length: s + gap, from: 0 });
      if (s < length) pieces.push({ points: [place, at, ...points.filter((_, k) => along(k) > s + 0.01)], ties: [tie, cord.ties[1]], length: length - s + gap, from: s - gap });
      this.#splitUp(cord, pieces, makeArt);
    }
    return knots;
  }

  /** How far along a line a shape that was drawn over it is tied to it, or null if it isn't. */
  #knotOf(cord, shape, ink) {
    const { length } = cord;
    const count = Math.max(2, Math.ceil(length / 0.05));
    const spots = Array.from({ length: count + 1 }, (_, k) => (k * length) / count);
    // Seen from what it hangs from, the first place comes first.
    if (!cord.ties[0] && cord.ties[1]) spots.reverse();
    const reach = KNOT_REACH + (cord.ink.width + ink.width) / 2;
    const gapAt = (s) => nearestOn(shape, cord.pointAt(s)).d;
    let k = spots.findIndex((s) => gapAt(s) < reach);
    while (k >= 0 && k < count && gapAt(spots[k + 1]) < gapAt(spots[k])) k++;
    let s = k < 0 ? null : spots[k];
    for (const end of cord.looseEnds) {
      const place = end ? length : 0;
      if (s === null ? gapAt(place) < END_REACH : Math.abs(place - s) < SHORT_TAIL) s = place;
    }
    if (s === null) return null;
    // Next to what it is tied to already, it would only get in the way.
    return cord.ties.some((tie, end) => tie && Math.abs(s - (end ? length : 0)) < SHORT_TAIL) ? null : s;
  }

  /** Replace a line by pieces of it: [{ points, ties, length, from }]. The player stays on the piece that they hold. */
  #splitUp(cord, pieces, makeArt) {
    const grip = this.#getMotor()?.grip;
    const held = grip?.cord === cord ? grip.s : null;
    for (const { points, ties, length, from } of pieces) {
      const piece = new Cord({ points, ink: cord.ink, art: makeArt(cord.ink), ties });
      piece.chain.setLength(length);
      piece.letGo = true;
      this.#moveLike(piece, cord);
      this.#show(piece);
      if (held === null || held < from || held > from + length) continue;
      grip.cord = piece;
      grip.s = held - from;
    }
    this.remove(cord);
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
   * What a line that starts or ends at a point would be tied to, or null. The loose end of another
   * line is given as { rope, end }, and the new line makes that one longer.
   * @param from where the line started, if this is its end
   * @param start what it was tied to there
   * @param snap whether it is pulled over to something that is close by, if it isn't on anything
   */
  tieAt(at, { width = 0.1, from = null, start = null, snap = false } = {}) {
    const near = (p) => from && dist(p, from) < 0.3; // both ends in the same place
    const stuck = this.#glue?.tieAt(at);
    if (stuck && !near(stuck.at)) return stuck;
    const end = this.endAt(at, start?.rope);
    if (end && !near(this.placeOf(end))) return end;
    const tie = this.#drawingAt(at, DRAWING_REACH + width / 2);
    if (tie) return near(this.placeOf(tie)) ? null : tie;
    const on = this.#groundAt(at, GROUND_REACH + width / 2, from);
    if (on || !snap) return on;
    return this.#glue?.snapAt(at, from) ?? this.#snapAt(at, from);
  }

  /** The nearest thing that a line is pulled over to, or else ground. */
  #snapAt(at, from) {
    const near = [this.#drawingAt(at, SNAP_THING), this.#groundAt(at, SNAP_THING, from, true)].filter((tie) => tie && !(from && dist(this.placeOf(tie), from) < SNAP_THING + 0.1));
    const tie = near.length ? nearest(near, (one) => dist(this.placeOf(one), at)).item : this.#groundAt(at, SNAP_GROUND, from);
    return tie && { ...tie, snapped: true };
  }

  /** The loose end of a line that is near a point, except of `not`. */
  endAt(at, not = null) {
    const ends = this.list.filter((cord) => cord !== not).flatMap((rope) => rope.looseEnds.map((end) => ({ rope, end, snapped: true })));
    const best = nearest(ends, (tie) => dist(this.placeOf(tie), at));
    return best?.d < END_REACH ? best.item : null;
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

  #groundAt(at, reach, from, isLoose = false) {
    const { world, RAPIER } = this.#physics;
    const drawn = new Set(this.#getStrokes().map(({ body }) => body.handle));
    const player = this.#getMotor()?.body.handle;
    const counts = (collider) => {
      const handle = collider.parent()?.handle;
      return handle !== player && !drawn.has(handle) && (!isLoose || collider.parent()?.isDynamic());
    };
    const found = world.projectPoint(at, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, counts);
    if (!found) return null;
    const { x, y } = found.point;
    const d = dist(found.point, at);
    if (d > reach && !found.isInside) return null;
    if (from && dist(found.point, from) < 0.3) return null;
    const body = found.collider.parent();
    const isMovable = body && !body.isFixed();
    // A rope that is let down to the floor should hang free, not be nailed to it.
    if (!isMovable && from && from.y > at.y + 0.5 && from.y - at.y > Math.abs(from.x - at.x) && (at.y - y) / (d || 1) > FLOOR) return null;
    return isMovable ? { body, local: toLocal(body, { x, y }) } : { at: { x, y }, ground: this.#isOnGround({ x, y }) };
  }

  /** Where a tie is now. */
  placeOf(tie) {
    if (tie.at) return tie.at;
    if (tie.rope) {
      const { x, y } = tie.rope.chain.nodes.at(tie.end ? -1 : 0);
      return { x, y };
    }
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
      const whole = pathLength(cord.points);
      this.#splitUp(cord, pieces.map(({ points, from, to }) => ({
        points,
        ties: [from > 0 ? null : cord.ties[0], to < whole - 1e-6 ? null : cord.ties[1]],
        // The same share of its length, which was stretched if it was tight.
        length: ((to - from) / whole) * cord.length,
        from: (from / whole) * cord.length,
      })), makeArt);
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
    for (let cord of [...this.list]) {
      this.#keepTies(cord);
      if (cord.tight && cord.span && !this.#canStretch(cord.ties)) cord = this.#slacken(cord);
      cord.before = cord.points;
      cord.age += dt;
      const ends = cord.ties.map((tie) => tie && this.#endOf(tie));
      const isLoose = cord.span && cord.ties.some((tie) => this.#bodyOf(tie) !== null);
      if (cord.tight) cord.route = cord.span ? this.#routeOf(cord, ends) : null;
      else cord.route = isLoose ? this.#overCorners(cord, ends) : null;
      if (!cord.route || cord.tight) cord.slide = null;
      cord.path = null;
      // It doesn't give under someone who hangs from it, or crossing it would be like a bungee jump.
      const isHeld = this.#getMotor()?.grip?.cord === cord;
      if (cord.route && !cord.tight) this.#haul(cord, ends, dt);
      else if (cord.route && !isHeld) this.#stretch(cord, ends, dt);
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
      else cord.letGo = true;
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

  /** Where a rope runs that is pulled tight around corners of the ground, or null if it isn't. */
  #overCorners(cord, [a, b]) {
    if (cord.slide === null && !cord.isBent) return null;
    const around = this.#aroundCorners(cord);
    const { points } = cord;
    const last = cord.slide === null ? points.flatMap((p, i) => [p, ...(i + 1 < points.length ? around(p, points[i + 1]) : [])]) : cord.route;
    const route = tighten([{ x: a.x, y: a.y }, ...last, { x: b.x, y: b.y }], this.#corners);
    const isTaut = pathLength(route) > cord.length * (cord.slide === null ? TAUT_SHARE : LIMP_SHARE);
    return isTaut && route.length > 2 ? route : null;
  }

  /** A rope that is pulled tight around corners slides over them, and lifts one end with the weight on the other. */
  #haul(cord, ends, dt) {
    const { chain, ink, route } = cord;
    const { nodes } = chain;
    const motor = this.#getMotor();
    const grip = motor?.grip?.cord === cord ? motor.grip : null;
    cord.wobble = null;
    cord.met.clear();
    const d = dist(route[0], route[1]) || 1;
    const first = { x: (route[1].x - route[0].x) / d, y: (route[1].y - route[0].y) / d };
    const { given, slide } = haul(dt, {
      route, length: cord.length, density: ink.density * ink.width, ends, gravity: this.#gravity,
      slide: cord.slide ?? (ends[0].vx * first.x + ends[0].vy * first.y), rider: grip && { s: grip.s, mass: BODY.mass },
    });
    cord.slide = slide;
    cord.ties.forEach((tie, k) => {
      this.#pull(tie, given[k], dt);
      this.#glue?.bear(tie, Math.abs(given[k].y) / dt);
      // What hangs from it swings out after a while.
      const pull = Math.hypot(given[k].x, given[k].y);
      if (!pull) return;
      const aside = { x: -given[k].y / pull, y: given[k].x / pull };
      const give = ends[k].give(aside.x, aside.y);
      if (give) this.#pull(tie, scaled(aside, (-(ends[k].vx * aside.x + ends[k].vy * aside.y) * CALM_SWING * dt) / give), dt);
    });
    const points = spread(route, nodes.length);
    nodes.forEach((node, i) => {
      // It is drawn tight over a few steps, not at once.
      const share = i === 0 || i === nodes.length - 1 ? 1 : 0.35;
      const [x, y] = [node.x + (points[i].x - node.x) * share, node.y + (points[i].y - node.y) * share];
      Object.assign(node, { vx: (x - node.x) / dt, vy: (y - node.y) / dt, x, y });
    });
    if (grip) motor.follow(cord.pointAt(grip.s), dt);
  }

  /** Whether a line between two ties can be a trampoline. If one end could move without the other, it would only yank at that. */
  #canStretch([a, b]) {
    return this.#bodyOf(a) === this.#bodyOf(b);
  }

  /** What a tight line was tied to has come loose, so it is a slack rope from now on. */
  #slacken(cord) {
    const { ink, art, ties } = cord;
    const rope = new Cord({ points: cord.points, ink, art, ties });
    this.#moveLike(rope, cord);
    const grip = this.#getMotor()?.grip;
    if (grip?.cord === cord) Object.assign(grip, { cord: rope, s: Math.min(grip.s, rope.length) });
    cord.gone = true;
    this.list = this.list.filter((c) => c !== cord);
    this.#show(rope);
    return rope;
  }

  /** The handle of what a tie is to if that can move, or null. A drawing in glue can't. */
  #bodyOf({ stroke, body }) {
    if (stroke) return stroke.glue ? null : stroke.body.handle;
    return body && !body.isFixed() ? body.handle : null;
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
    // A rope with slack doesn't pull at what it is tied to, though its own weight would do that a little.
    const isIdle = cord.span && !grip && !cord.isBent && dist(ends[0], ends[1]) < cord.length * TAUT_SHARE;
    const given = chain.step(dt, {
      ends: isIdle ? ends.map((end) => ({ ...end, gravity: { x: 0, y: 0 }, give: () => 0 })) : ends,
      gravity: this.#gravity,
      flow,
      load: grip && { s: grip.s, mass: BODY.mass, push: grip.push },
      calm: cord.span && cord.isBent ? CALM_BENT : undefined, // as it was in the last step
      around: cord.tight ? undefined : this.#aroundCorners(cord),
      slides: cord.span || cord.letGo || Boolean(grip),
    });
    if (cord.isBent && (cord.span || cord.letGo || grip)) this.#slowDown(cord, ends, dt);
    cord.ties.forEach((tie, k) => {
      if (!tie) return;
      if (!isIdle) this.#pull(tie, cord.isBent && cord.span && !cord.tight && !grip ? this.#heldBack(ends[k], given[k], dt) : given[k], dt);
      // Only what hangs on it counts, not how tight the line is.
      const { x: gx, y: gy } = this.#gravity;
      this.#glue?.bear(tie, Math.abs(given[k].x * gx + given[k].y * gy) / Math.hypot(gx, gy) / dt);
    });
    this.#keepOut(cord, from);
    if (grip) motor.follow(cord.pointAt(grip.s), dt);
  }

  /**
   * What is left of the pull of a slack rope over a corner on an end of it. By its weight alone it can
   * slow down what falls away from it, and hold up what hangs from it, but it sets nothing in motion.
   */
  #heldBack(end, given, dt) {
    const size = Math.hypot(given.x, given.y);
    if (!size) return given;
    const way = scaled(given, 1 / size);
    const give = end.give(way.x, way.y);
    if (!give) return given;
    const { x: gx, y: gy } = this.#gravity;
    const falls = -(gx * way.x + gy * way.y);
    const isHanging = falls > 0.8 * Math.hypot(gx, gy);
    const away = -(end.vx * way.x + end.vy * way.y) + (isHanging ? falls * dt : 0);
    return scaled(way, Math.min(size, Math.max(0, away) / give));
  }

  /** Gives the corners of the ground that a piece of a line runs around, and notes whether there are any. */
  #aroundCorners(cord) {
    const { nodes, spacing } = cord.chain;
    const [xs, ys] = [nodes.map(({ x }) => x), nodes.map(({ y }) => y)];
    const [left, right, low, high] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
    const near = this.#corners.filter(({ x, y }) => x > left && x < right && y > low && y < high);
    cord.bends = new Set();
    return (a, b) => {
      const corners = near.length ? cutOff(a, b, near, spacing) : [];
      for (const corner of corners) cord.bends.add(corner);
      return corners;
    };
  }

  /** A rope rubs on the corners that it slides over, so that a heavy weight doesn't fling up what is light. */
  #slowDown(cord, ends, dt) {
    const { nodes, pulls } = cord.chain;
    ends.forEach((end, k) => {
      if (!end) return;
      const [i, j, pull] = k ? [nodes.length - 1, nodes.length - 2, pulls.at(-1)] : [0, 1, pulls[0]];
      if (!pull) return;
      const d = dist(nodes[i], nodes[j]) || 1;
      const way = { x: (nodes[j].x - nodes[i].x) / d, y: (nodes[j].y - nodes[i].y) / d };
      const give = end.give(way.x, way.y);
      if (!give) return;
      const speed = end.vx * way.x + end.vy * way.y;
      const impulse = Math.min(PULLEY_DRAG * speed ** 2 * dt, (0.2 * Math.abs(speed)) / give);
      this.#pull(cord.ties[k], scaled(way, -Math.sign(speed) * impulse), dt);
    });
  }

  /** Stop the points of a line at solid things. */
  #keepOut(cord, from) {
    const { RAPIER, world } = this.#physics;
    const { nodes } = cord.chain;
    const skipped = new Set(cord.ties.map((tie) => (tie?.stroke?.body ?? tie?.body)?.handle));
    skipped.add(this.#getMotor()?.body.handle);
    const counts = (collider) => !skipped.has(collider.parent()?.handle);
    // Small enough for a line that is pulled tight around a corner to be clear of the ground.
    const ball = new RAPIER.Ball(CORNER_GAP * 0.55);
    const share = cord.isBent && cord.span ? 1 : DRAG_ALONG;
    const { pulls } = cord.chain;
    nodes.forEach((node, k) => {
      if ((k === 0 && cord.ties[0]) || (k === nodes.length - 1 && cord.ties[1])) return;
      // The pull of the line guides it around a corner. To stop it there as well would jerk at it.
      if (cord.span && Math.min(pulls[k - 1] ?? 0, pulls[k] ?? 0) > GUIDED && [...cord.bends].some((corner) => dist(corner, node) < CORNER_ROOM)) return;
      const start = from[k];
      const move = { x: node.x - start.x, y: node.y - start.y };
      const length = Math.hypot(move.x, move.y);
      if (length < 1e-6) return;
      const hit = world.castShape(start, 0, move, ball, 0, 1 + SKIN / length, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, counts);
      if (!hit) return;
      const { x: nx, y: ny } = hit.normal1;
      const t = Math.max(0, hit.time_of_impact - SKIN / length);
      const rest = (1 - t) * (-move.x * ny + move.y * nx) * share; // slides on along the surface
      const out = hit.time_of_impact === 0 ? SKIN * 3 : 0; // something moved into it
      node.x = start.x + move.x * t - ny * rest + nx * out;
      node.y = start.y + move.y * t + nx * rest + ny * out;
      const along = (-node.vx * ny + node.vy * nx) * share;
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
    // What presses the band in by more than its own size is still in it, and not on the other side.
    const met = known.get(key);
    const beside = low > 0 ? 1 : high < 0 ? -1 : 0;
    if (beside && !(met?.on && beside !== met.side)) {
      known.set(key, { side: beside, on: false });
      return 0;
    }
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
