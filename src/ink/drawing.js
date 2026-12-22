import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { emit } from '../core/events.js';
import { StrokeArt } from './art.js';
import { aimsAtWheel, axlePoint, pin, toLocal, toWorld, wheelRadius } from './axle.js';
import { Bits } from './bits.js';
import { containsPoint, dist, pathLength } from './geometry.js';
import { InkHud } from './hud.js';
import { BRUSHES, dip, PENCIL } from './inks.js';
import { Pen } from './pen.js';
import { Reserves } from './reserves.js';
import { Sketch, SKETCH_WIDTH } from './sketch.js';
import { applyFill, createStrokeBody, loopOf, shapeStroke } from './stroke.js';

const DRAWING_TIME_SCALE = 0.04;
const MIN_STEP = 0.03; // metres the pen moves before the line grows
const MIN_LENGTH = 0.25; // anything shorter is a stray click, and costs nothing
const ERASER_REACH = 0.3;
const PAUSE = 0.12; // seconds the pen rests before ink gathers under it
const POUR_SPEED = 1.3; // square metres per real second while filling a shape
const HOLD_TIME = 0.15; // seconds of holding still before a shape fills or a sketch is inked
const HOLD_REACH = 0.2; // moving further than this in that time starts a line instead

const SKETCH_REACH = 0.28; // how near a sketch the pen must be held to ink it
const END_REACH = 0.3; // how near the end of a line to start for the line to continue
const INKING_SPEED = 9; // metres per real second while a sketch turns into ink
const INKING_TIME = 1.2; // seconds at most, so long sketches go faster

/**
 * Drawing with the mouse. Ink lines use up a reserve and become physical when the button is
 * released. Pencil lines are free sketches, which the pen can turn into ink.
 */
export class Drawing {
  /** Set to false to stop new lines, such as once the level is won. */
  enabled = true;
  /** Finished drawings that are part of the world. */
  strokes = [];
  /** Pencil lines. They aren't part of the world. */
  sketches = [];

  #physics;
  #view;
  #loop;
  #getPlayerCollider;
  #pens; // one for each brush, because a wider line fits through less
  #selected; // an ink, or 'pencil'
  #ink; // the ink on the brush, which sketches are priced in
  #line = null; // the line being drawn
  #pressed = null; // a press on a sketch or in a closed shape, which may still become a line
  #inking = null; // the sketch being turned into ink
  #pouring = null; // the closed shape being filled
  #waiting = []; // finished lines that the player is standing in
  #cursor = null;
  #hover = null;
  #listeners = new AbortController();

  constructor({ physics, view, loop, ink, killY, getPlayerCollider = () => null, onSelect = () => {} }) {
    this.#physics = physics;
    this.#view = view;
    this.#loop = loop;
    this.#getPlayerCollider = getPlayerCollider;
    this.#pens = Object.fromEntries(Object.entries(BRUSHES).map(([id, { width }]) => [id, new Pen(physics, width)]));
    this.killY = killY;
    this.onSelect = onSelect;
    this.reserves = new Reserves(ink);
    this.#ink = dip(Object.keys(ink)[0]);
    this.#selected = this.#ink.id;
    this.hud = new InkHud(this.reserves, { onSelect: (id) => this.select(id), onBrush: (id) => this.selectBrush(id) });
    this.joinRing = this.#makeJoinRing();
    this.bits = new Bits(view.scene);
    this.#listen(view.canvas);
    this.#reportTool();
  }

  #reportTool() {
    const pencil = this.#selected === 'pencil';
    this.onSelect({ tool: pencil ? 'pencil' : 'pen', width: pencil ? SKETCH_WIDTH : this.#ink.width });
  }

  /** True while the mouse button is held to draw, fill or ink something. */
  get drawing() {
    return Boolean(this.#line || this.#pouring || this.#pressed || this.#inking);
  }

  select(id) {
    if (this.drawing) return;
    if (id in this.reserves.capacity) this.#dip(id, this.#ink.brush);
    else if (id !== 'pencil') return;
    this.#selected = id;
    this.#reportTool();
  }

  /** Change how thick ink lines are. Sketches show what they would cost with this brush. */
  selectBrush(id) {
    if (this.drawing || !(id in BRUSHES)) return;
    this.#dip(this.#ink.id, id);
    this.#reportTool();
  }

  #stepBrush(by) {
    const ids = Object.keys(BRUSHES);
    this.selectBrush(ids[ids.indexOf(this.#ink.brush) + by]);
  }

  #dip(inkId, brushId) {
    this.#ink = dip(inkId, brushId);
    for (const sketch of this.sketches) sketch.ink = this.#ink;
  }

  /** Clear the page and refill every reserve. */
  reset() {
    this.#line?.art?.dispose();
    this.#line?.sketch?.dispose();
    this.#line = null;
    this.#inking = null;
    this.#pouring = null;
    this.#pressed = null;
    this.#loop.targetTimeScale = 1;
    for (const { art } of this.#waiting) art.dispose();
    this.#waiting = [];
    for (const stroke of this.strokes) this.#remove(stroke);
    this.strokes = [];
    for (const sketch of this.sketches) sketch.dispose();
    this.sketches = [];
    this.bits.clear();
    this.reserves.refill();
  }

  /** Dissolve every finished drawing that overlaps one of these colliders. The ink is lost. */
  dissolve(colliders) {
    const { world } = this.#physics;
    const touches = (stroke) => {
      for (let i = 0; i < stroke.body.numColliders(); i++) {
        if (colliders.some((c) => world.intersectionPair(stroke.body.collider(i), c))) return true;
      }
      return false;
    };
    for (const stroke of this.strokes.filter(touches)) {
      const points = stroke.bend?.points ?? stroke.points;
      for (let i = 0; i < points.length; i += 3) this.bits.spray(toWorld(stroke.body, points[i]), stroke.ink.line, 1, 1.5);
      this.#remove(stroke);
      this.strokes = this.strokes.filter((s) => s !== stroke);
      if (stroke === this.#pouring) this.#finish();
    }
  }

  /** Remove everything this added to the page, the scene and the world. */
  dispose() {
    this.reset();
    this.#listeners.abort();
    this.joinRing.removeFromParent();
    this.hud.dispose();
  }

  fixedUpdate(dt) {
    this.#waiting = this.#waiting.filter((line) => !this.#tryToSolidify(line));
    for (const stroke of [...this.strokes]) if (stroke.bend) this.#flex(stroke, dt);
    this.strokes = this.strokes.filter((stroke) => {
      if (stroke.body.translation().y > this.killY) return true;
      this.#remove(stroke);
      if (stroke === this.#pouring) this.#finish();
      return false;
    });
  }

  render(alpha, realDt) {
    if (this.#pressed && (this.#pressed.age += realDt) > HOLD_TIME) this.#beginHold();
    if (this.#line) this.#extend(this.#view.screenToWorld(this.#cursor.x, this.#cursor.y));
    if (this.#pouring) this.#pour(POUR_SPEED * realDt);
    if (this.#inking) this.#inkMore(realDt);
    if (this.#line?.art) this.#rest(this.#line, realDt);
    if (this.#line?.changed) this.#redraw(this.#line);
    this.#showRing();
    this.#showCosts();
    for (const stroke of this.strokes) {
      if (stroke.wet) stroke.wet = stroke.art.dry(realDt);
      if (!stroke.bend) continue;
      if (stroke.flexing || stroke.wasFlexing) {
        stroke.art.setShape({ points: stroke.bend.pointsAt(alpha), closed: false });
        stroke.wasFlexing = stroke.flexing;
      }
      if (!stroke.wet) stroke.art.showStrain(stroke.bend.strain);
    }
    this.bits.update(realDt * this.#loop.timeScale);
    this.hud.update({ selected: this.#selected, brush: this.#ink.brush, drawing: this.drawing });
  }

  #listen(canvas) {
    const { signal } = this.#listeners;
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal });
    on(canvas, 'pointerdown', (e) => {
      if (!this.enabled) return;
      this.#hover = { x: e.clientX, y: e.clientY };
      if (e.button === 2 && !this.drawing) this.#erase(this.#view.screenToWorld(e.clientX, e.clientY));
      if (e.button !== 0 || !e.isPrimary || this.drawing) return;
      canvas.setPointerCapture(e.pointerId);
      this.#cursor = { x: e.clientX, y: e.clientY };
      const at = this.#view.screenToWorld(e.clientX, e.clientY);
      if (!this.#press(at)) this.#begin(at);
    });
    on(canvas, 'pointermove', (e) => {
      if (!e.isPrimary) return;
      this.#hover = { x: e.clientX, y: e.clientY };
      if (!this.drawing) return;
      // Browsers merge quick mouse moves into one event. Unpack them to keep curves round.
      const moves = e.getCoalescedEvents?.() ?? [];
      for (const { clientX, clientY } of moves.length ? moves : [e]) {
        this.#cursor = { x: clientX, y: clientY };
        const to = this.#view.screenToWorld(clientX, clientY);
        if (this.#pressed) this.#dragFromPress(to);
        this.#extend(to);
      }
    });
    on(canvas, 'pointerup', (e) => e.isPrimary && this.#finish());
    on(canvas, 'pointercancel', (e) => e.isPrimary && this.#finish());
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(window, 'blur', () => this.#finish());
    on(window, 'keydown', (e) => {
      const id = [...Object.keys(this.reserves.capacity), 'pencil'][Number(e.key) - 1];
      if (id) this.select(id);
      if (e.code === 'KeyQ') this.#stepBrush(-1);
      if (e.code === 'KeyE') this.#stepBrush(1);
    });
  }

  #begin(at) {
    const pencil = this.#selected === 'pencil';
    const ink = this.#ink;
    if (!pencil && this.reserves.left[ink.id] <= 0) return;
    // Starting at the end of a line continues it. A sketch can continue ink or another sketch.
    const old = pencil ? this.#sketchEnd(at) : null;
    const end = old ? null : this.#strokeEnd(at, ink);
    const line = { ink, points: [], base: old?.path ?? [], through: this.#wheelsAt(at), changed: true, joins: false };
    line.blocks = this.#blocks(line.through, end?.stroke);
    const tip = (old ?? end)?.path.at(-1);
    // The end of a line usually rests on something, so lift the pen clear of that first.
    const start = this.#pens[ink.brush].findStart(tip ?? at, line.blocks);
    if (!start) return;
    if (tip && tip !== start) line.points.push(tip);
    line.points.push(start);
    if (pencil) {
      line.sketch = old?.sketch ?? new Sketch({ scene: this.#view.scene, ink });
      this.sketches = this.sketches.filter((sketch) => sketch !== line.sketch);
    } else {
      line.art = new StrokeArt(ink);
      line.art.dry(0);
      this.#view.scene.add(line.art.group);
      if (end) this.#hold(line, end);
    }
    this.#line = line;
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
  }

  #wheelsAt(at) {
    return new Set(
      this.strokes.filter(({ wheel, points, body }) => wheel && containsPoint(points, toLocal(body, at))),
    );
  }

  /** Which colliders a line can't pass: all but the wheels it goes through and what it continues. */
  #blocks(through, extended = null) {
    return (collider) => {
      const handle = collider.parent()?.handle;
      return handle !== extended?.body.handle && ![...through].some(({ body }) => body.handle === handle);
    };
  }

  /** The open line of this ink and thickness that has an end here, with its path in the world leading up to that end. */
  #strokeEnd(at, ink, reach = END_REACH) {
    let best = null;
    for (const stroke of this.strokes) {
      if (stroke.closed || stroke.ink.id !== ink.id || stroke.ink.brush !== ink.brush) continue;
      const first = toWorld(stroke.body, stroke.points[0]);
      const last = toWorld(stroke.body, stroke.points.at(-1));
      for (const [end, flip] of [[first, true], [last, false]]) {
        if (dist(end, at) > reach) continue;
        reach = dist(end, at);
        best = { stroke, flip };
      }
    }
    if (!best) return null;
    const path = best.stroke.points.map((p) => toWorld(best.stroke.body, p));
    return { stroke: best.stroke, path: best.flip ? path.reverse() : path };
  }

  #sketchEnd(at) {
    for (const sketch of this.sketches) {
      const { raw, shape } = sketch;
      if (shape.closed) continue;
      if (dist(raw.at(-1), at) <= END_REACH) return { sketch, path: raw };
      if (dist(raw[0], at) <= END_REACH) return { sketch, path: [...raw].reverse() };
    }
    return null;
  }

  /** Hold an ink line still while it is being continued. */
  #hold(line, { stroke, path }) {
    const { body } = stroke;
    line.extends = { stroke, velocity: body.linvel(), spin: body.angvel() };
    line.base = path;
    body.setBodyType(this.#physics.RAPIER.RigidBodyType.Fixed, true);
  }

  #letGo({ stroke, velocity, spin }) {
    if (!this.strokes.includes(stroke)) return;
    stroke.body.setBodyType(this.#physics.RAPIER.RigidBodyType.Dynamic, true);
    stroke.body.setLinvel(velocity, true);
    stroke.body.setAngvel(spin, true);
  }

  #extend(to) {
    const line = this.#line;
    if (!line || dist(line.points.at(-1), to) < MIN_STEP) return;
    for (const stroke of this.strokes) if (aimsAtWheel(stroke, to)) line.through.add(stroke);
    for (const p of this.#pens[line.ink.brush].move(line.points.at(-1), to, line.blocks)) {
      const from = line.points.at(-1);
      const step = dist(from, p);
      if (step < 1e-3) continue;
      const afford = line.sketch ? Infinity : this.reserves.metresLeft(line.ink);
      const t = Math.min(1, afford / step);
      line.points.push({ x: from.x + (p.x - from.x) * t, y: from.y + (p.y - from.y) * t });
      line.changed = true;
      if (t < 1) {
        this.reserves.left[line.ink.id] = 0;
        this.#finish();
        return;
      }
      if (!line.sketch) this.reserves.spend(line.ink, step);
    }
  }

  /** The whole path of a line, including what it continues. */
  #path({ base, points }) {
    return [...base.slice(0, -1), ...points];
  }

  /** Ink gathers in a blot where the pen stops. It is only for show and costs nothing. */
  #rest(line, realDt) {
    line.resting = line.changed ? 0 : (line.resting ?? 0) + realDt;
    if (line.resting > PAUSE) line.art.pool(line.points.at(-1), realDt);
  }

  #redraw(line) {
    line.changed = false;
    const path = this.#path(line);
    if (line.sketch) line.sketch.set(path, { points: path, closed: false });
    else line.art.setShape({ points: line.points, closed: false });
    line.joins = path.length > 2 && loopOf(path) !== null;
  }

  /** Circles the start of a line that would close if let go, or an end that can be continued. */
  #showRing() {
    let at = null;
    if (this.#line?.joins) [at] = this.#path(this.#line);
    else if (!this.drawing && this.enabled && this.#hover) {
      const cursor = this.#view.screenToWorld(this.#hover.x, this.#hover.y);
      const sketch = this.#selected === 'pencil' && this.#sketchEnd(cursor);
      at = (sketch || this.#strokeEnd(cursor, this.#ink))?.path.at(-1);
    }
    this.joinRing.visible = Boolean(at);
    if (at) this.joinRing.position.set(at.x, at.y, 3);
  }

  #showCosts() {
    for (const sketch of this.sketches) {
      // While it is being inked, its ink has already been taken out of the reserve.
      const paid = this.#inking?.sketch === sketch ? sketch.cost : 0;
      sketch.updateLabel(this.#view, this.reserves.left[sketch.ink.id] + paid);
    }
    const { sketch, points, ink } = this.#line ?? {};
    if (sketch?.raw) sketch.updateLabel(this.#view, this.reserves.left[ink.id], points.at(-1));
  }

  /** Handle a press on a sketch, or inside a closed shape with room for ink. False if neither. */
  #press(at) {
    if (this.#selected === 'pencil') return false;
    const sketch = this.#nearestSketch(at, SKETCH_REACH);
    const stroke = this.strokes.find(
      ({ fill, points, body, ink }) =>
        fill && fill.share < 1 && this.reserves.left[ink.id] > 0 && containsPoint(points, toLocal(body, at)),
    );
    if (!sketch && !stroke) return false;
    this.#pressed = { sketch, stroke, at, local: stroke && toLocal(stroke.body, at), age: 0 };
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
    return true;
  }

  /** Dragging out of a press draws a line, except inside shapes that no line can leave. */
  #dragFromPress(to) {
    const { sketch, stroke, at } = this.#pressed;
    if (dist(at, to) < HOLD_REACH) return;
    if (!sketch && !stroke.wheel) {
      this.#beginHold();
      return;
    }
    this.#pressed = null;
    this.#loop.targetTimeScale = 1;
    this.#begin(at);
  }

  #beginHold() {
    const { sketch, stroke, local } = this.#pressed;
    this.#pressed = null;
    if (sketch) {
      this.#beginInking(sketch);
      return;
    }
    stroke.fill.pourAt(local);
    this.#pouring = stroke;
  }

  /** Start turning a sketch into ink, if there is enough ink and nothing is in the way. */
  #beginInking(sketch) {
    const { raw, ink } = sketch;
    const end = this.#strokeEnd(raw[0], ink, 0.12);
    const other = end ? null : this.#strokeEnd(raw.at(-1), ink, 0.12);
    const path = other ? [...raw].reverse() : raw;
    const joined = end ?? other;
    const through = new Set(this.strokes.filter((stroke) => raw.some((p) => aimsAtWheel(stroke, p))));
    const blocks = this.#blocks(through, joined?.stroke);
    const player = this.#getPlayerCollider()?.handle;
    const clear = path.every((p) => this.#pens[ink.brush].fits(p, (c) => c.handle !== player && blocks(c)));
    if (!clear || sketch.cost > this.reserves.left[ink.id] + 1e-6) {
      sketch.refuse();
      this.#loop.targetTimeScale = 1;
      return;
    }
    const line = { ink, points: path, base: [], through };
    if (joined) this.#hold(line, joined);
    if (other) sketch.set(path, sketch.shape);
    this.#inking = { sketch, line, metres: 0, speed: Math.max(INKING_SPEED, sketch.length / INKING_TIME) };
  }

  #inkMore(realDt) {
    const { sketch, line, metres, speed } = this.#inking;
    const step = Math.min(speed * realDt, sketch.length - metres);
    this.reserves.spend(line.ink, step);
    this.#inking.metres += step;
    sketch.showInked(this.#inking.metres);
    if (this.#inking.metres < sketch.length - 1e-6) return;

    this.#inking = null;
    this.#loop.targetTimeScale = 1;
    this.#removeSketch(sketch);
    line.art = new StrokeArt(line.ink);
    line.art.dry(0);
    this.#view.scene.add(line.art.group);
    this.#complete(line);
  }

  /** Letting go early leaves the sketch as it was and gives the ink back. */
  #stopInking() {
    const { sketch, line, metres } = this.#inking;
    this.#inking = null;
    this.reserves.refund(line.ink, metres);
    sketch.showInked(0);
    if (line.extends) this.#letGo(line.extends);
  }

  #removeSketch(sketch) {
    sketch.dispose();
    this.sketches = this.sketches.filter((s) => s !== sketch);
  }

  #nearestSketch(at, reach) {
    let nearest = null;
    for (const sketch of this.sketches) {
      for (const p of sketch.shape.points) {
        if (dist(p, at) < reach) [nearest, reach] = [sketch, dist(p, at)];
      }
    }
    return nearest;
  }

  #pour(area) {
    const { fill, ink, body, art } = this.#pouring;
    const poured = Math.min(area, fill.areaLeft, this.reserves.areaLeft(ink));
    fill.pour(poured);
    this.reserves.spendOnFill(ink, poured);
    applyFill(body, fill, ink);
    art.showFill(fill);
    if (poured < area) this.#finish();
  }

  #finish() {
    if (this.#pouring || this.#pressed || this.#inking) {
      if (this.#inking) this.#stopInking();
      this.#pouring = null;
      this.#pressed = null;
      this.#loop.targetTimeScale = 1;
    }
    const line = this.#line;
    if (!line) return;
    this.#line = null;
    this.#loop.targetTimeScale = 1;
    const length = pathLength(line.points);
    if (line.sketch) {
      // Too short to be meant: put back the sketch it continued, if any.
      const path = length < MIN_LENGTH ? line.base : this.#path(line);
      if (path.length) {
        line.sketch.set(path, shapeStroke(path));
        this.sketches.push(line.sketch);
      } else line.sketch.dispose();
      return;
    }
    if (length < MIN_LENGTH) {
      this.reserves.refund(line.ink, length);
      line.art.dispose();
      if (line.extends) this.#letGo(line.extends);
      return;
    }
    this.#complete(line);
  }

  /** Make a finished ink line part of the world. */
  #complete(line) {
    line.length = pathLength(line.points);
    line.shape = shapeStroke(this.#path(line));
    // Until it is solid, a continued line shows only its new part. The old part is still there.
    line.art.setShape(line.extends ? { points: line.points, closed: false } : line.shape);
    if (!this.#tryToSolidify(line)) this.#waiting.push(line);
  }

  /** Give the line a body, unless the player is in the way. It hangs in the air until they move. */
  #tryToSolidify(line) {
    if (this.#touchesPlayer(line)) return false;
    if (this.strokes.includes(line.extends?.stroke)) this.#replace(line);
    // The line it continued may be gone by now, such as into a stain.
    else this.#solidify(line.extends ? { ...line, shape: shapeStroke(line.points) } : line);
    return true;
  }

  /** Swap a line that was continued for one that includes the new part. */
  #replace(line) {
    const { stroke: old, velocity, spin } = line.extends;
    const { body } = old;
    const origin = body.translation();
    const axles = old.axles
      .filter(({ wheel }) => this.strokes.includes(wheel))
      .map(({ wheel, anchor }) => ({ wheel, at: toWorld(body, anchor) }));
    this.strokes = this.strokes.filter((s) => s !== old);
    this.#remove(old);
    for (const { wheel } of axles) line.through.delete(wheel);

    const stroke = this.#solidify({ ...line, length: old.length + line.length, axles });
    const c = stroke.body.translation();
    stroke.body.setLinvel({ x: velocity.x - spin * (c.y - origin.y), y: velocity.y + spin * (c.x - origin.x) }, true);
    stroke.body.setAngvel(spin, true);
  }

  #solidify({ shape, ink, art, length, through = [], axles: kept = [] }) {
    const added = [...through]
      .filter((wheel) => this.strokes.includes(wheel))
      .map((wheel) => ({ wheel, at: axlePoint(shape.points, wheel) }))
      .filter(({ at }) => at);
    const axles = [...kept, ...added];
    const wheels = axles.map(({ wheel }) => wheel.body);
    const { body, points, closed, bend, fill } = createStrokeBody(this.#physics, shape, ink, wheels);
    art.setShape({ points, closed }, { local: true });
    this.#physics.track(body, art.group);
    const stroke = { body, art, ink, closed, points, bend, fill, length, wet: true, axles: [] };
    stroke.wheel = fill ? wheelRadius(points) : 0;
    for (const { wheel, at } of axles) this.#attach(stroke, wheel, at);
    this.strokes.push(stroke);
    return stroke;
  }

  #attach(stroke, wheel, at) {
    const anchor = pin(this.#physics, stroke.body, wheel.body, at);
    stroke.axles.push({ wheel, anchor });
    stroke.bend?.axles.push(anchor);
    stroke.art.addHub(anchor);
  }

  /** Bend a line under the load it carries, and snap it if that is too much. */
  #flex(stroke, dt) {
    const { changed, snapAt } = stroke.bend.update(dt);
    stroke.flexing = changed;
    stroke.wasFlexing ||= changed;
    if (snapAt >= 0) this.#snap(stroke, snapAt);
  }

  #snap(stroke, at) {
    const { body, ink, bend } = stroke;
    const origin = body.translation();
    const v = body.linvel();
    const spin = body.angvel();
    const points = bend.points.map((p) => toWorld(body, p));
    const axles = stroke.axles.map(({ wheel, anchor }) => ({ wheel, at: toWorld(body, anchor) }));
    this.#remove(stroke);
    this.strokes.splice(this.strokes.indexOf(stroke), 1);
    this.bits.spray(points[at], ink.line, 9, 5);
    emit('snap', { ...points[at], color: ink.line });

    // Leave out the broken point itself, so the two halves don't start inside each other.
    const pieces = [];
    for (const half of [points.slice(0, at), points.slice(at + 1)]) {
      if (pathLength(half) < MIN_LENGTH) continue;
      const art = new StrokeArt(ink);
      this.#view.scene.add(art.group);
      const piece = this.#solidify({ shape: { points: half, closed: false }, ink, art, length: pathLength(half) });
      piece.wet = false;
      const c = piece.body.translation();
      piece.body.setLinvel({ x: v.x - spin * (c.y - origin.y), y: v.y + spin * (c.x - origin.x) }, true);
      piece.body.setAngvel(spin, true);
      pieces.push({ piece, half });
    }
    // Each wheel stays on the piece that its axle went through.
    for (const { wheel, at: axle } of axles) {
      if (!pieces.length || !this.strokes.includes(wheel)) continue;
      const gap = ({ half }) => Math.min(...half.map((p) => dist(p, axle)));
      const nearest = pieces.reduce((a, b) => (gap(b) < gap(a) ? b : a));
      this.#attach(nearest.piece, wheel, axle);
    }
  }

  /** Rub out the sketch nearest to a point. */
  #erase(at) {
    const sketch = this.#nearestSketch(at, ERASER_REACH);
    if (!sketch) return;
    const { points } = sketch.shape;
    for (let i = 0; i < points.length; i += 4) this.bits.spray(points[i], PENCIL.line, 1, 1.5);
    this.#removeSketch(sketch);
  }

  #touchesPlayer({ points, ink }) {
    const player = this.#getPlayerCollider();
    if (!player) return false;
    const ball = new this.#physics.RAPIER.Ball(ink.width / 2);
    return points.some((p) => player.intersectsShape(ball, p, 0));
  }

  #remove({ body, art }) {
    this.#physics.remove(body);
    art.dispose();
  }

  #makeJoinRing() {
    const circle = Array.from({ length: 28 }, (_, i) => {
      const t = (i / 28) * Math.PI * 2;
      return { x: Math.cos(t) * 0.26, y: Math.sin(t) * 0.26 };
    });
    const ring = new THREE.Mesh(lineGeometry(circle, 0.05, { closed: true }), lineMaterial(0x4fae4a, { vivid: true }));
    ring.visible = false;
    this.#view.scene.add(ring);
    return ring;
  }
}
