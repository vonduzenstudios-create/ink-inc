import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { StrokeArt } from './art.js';
import { Bits } from './bits.js';
import { containsPoint, dist, pathLength } from './geometry.js';
import { InkHud } from './hud.js';
import { INKS, LINE_WIDTH } from './inks.js';
import { Pen } from './pen.js';
import { Reserves } from './reserves.js';
import { applyFill, createStrokeBody, loopOf, shapeStroke } from './stroke.js';

const DRAWING_TIME_SCALE = 0.04;
const MIN_STEP = 0.03; // metres the pen moves before the line grows
const MIN_LENGTH = 0.25; // anything shorter is a stray click, and costs nothing
const ERASER_REACH = 0.3;
const POUR_SPEED = 1.3; // square metres per real second while filling a shape

/** Drawing with the mouse. Lines use up ink and become physical when the button is released. */
export class Drawing {
  /** Set to false to stop new lines, such as once the level is won. */
  enabled = true;
  /** Finished drawings that are part of the world. */
  strokes = [];

  #physics;
  #view;
  #loop;
  #getPlayerCollider;
  #pen;
  #selected;
  #line = null; // the line being drawn
  #pouring = null; // the closed shape being filled
  #waiting = []; // finished lines that the player is standing in
  #cursor = null;
  #listeners = new AbortController();

  constructor({ physics, view, loop, ink, killY, getPlayerCollider = () => null }) {
    this.#physics = physics;
    this.#view = view;
    this.#loop = loop;
    this.#getPlayerCollider = getPlayerCollider;
    this.#pen = new Pen(physics);
    this.killY = killY;
    this.reserves = new Reserves(ink);
    this.#selected = Object.keys(ink)[0];
    this.hud = new InkHud(this.reserves, (id) => this.select(id));
    this.joinRing = this.#makeJoinRing();
    this.bits = new Bits(view.scene);
    this.#listen(view.canvas);
  }

  /** True while the mouse button is held to draw a line or fill a shape. */
  get drawing() {
    return this.#line !== null || this.#pouring !== null;
  }

  select(id) {
    if (!this.drawing && id in this.reserves.capacity) this.#selected = id;
  }

  /** Clear the page and refill every reserve. */
  reset() {
    this.#line?.art.dispose();
    this.#line = null;
    this.#pouring = null;
    this.#loop.targetTimeScale = 1;
    for (const { art } of this.#waiting) art.dispose();
    this.#waiting = [];
    for (const stroke of this.strokes) this.#remove(stroke);
    this.strokes = [];
    this.bits.clear();
    this.reserves.refill();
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
    if (this.#line) this.#extend(this.#view.screenToWorld(this.#cursor.x, this.#cursor.y));
    if (this.#pouring) this.#pour(POUR_SPEED * realDt);
    if (this.#line?.changed) this.#redraw(this.#line);
    this.joinRing.visible = this.#line?.joins ?? false;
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
    this.hud.update(this.#selected, this.drawing);
  }

  #listen(canvas) {
    const { signal } = this.#listeners;
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal });
    on(canvas, 'pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.button === 2 && !this.drawing) this.#erase(this.#view.screenToWorld(e.clientX, e.clientY));
      if (e.button !== 0 || !e.isPrimary || this.drawing) return;
      canvas.setPointerCapture(e.pointerId);
      this.#cursor = { x: e.clientX, y: e.clientY };
      const at = this.#view.screenToWorld(e.clientX, e.clientY);
      if (!this.#beginPour(at)) this.#begin(at);
    });
    on(canvas, 'pointermove', (e) => {
      if (!e.isPrimary || !this.drawing) return;
      // Browsers merge quick mouse moves into one event. Unpack them to keep curves round.
      const moves = e.getCoalescedEvents?.() ?? [];
      for (const { clientX, clientY } of moves.length ? moves : [e]) {
        this.#cursor = { x: clientX, y: clientY };
        this.#extend(this.#view.screenToWorld(clientX, clientY));
      }
    });
    on(canvas, 'pointerup', (e) => e.isPrimary && this.#finish());
    on(canvas, 'pointercancel', (e) => e.isPrimary && this.#finish());
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(window, 'blur', () => this.#finish());
    on(window, 'keydown', (e) => {
      const id = Object.keys(this.reserves.capacity)[Number(e.key) - 1];
      if (id) this.select(id);
    });
  }

  #begin(at) {
    const ink = INKS[this.#selected];
    if (this.reserves.left[this.#selected] <= 0) return;
    const start = this.#pen.findStart(at);
    if (!start) return;
    const art = new StrokeArt(ink);
    art.dry(0);
    this.#view.scene.add(art.group);
    this.#line = { inkId: this.#selected, ink, art, points: [start], changed: true, joins: false };
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
  }

  #extend(to) {
    const line = this.#line;
    if (!line || dist(line.points.at(-1), to) < MIN_STEP) return;
    for (const p of this.#pen.move(line.points.at(-1), to)) {
      const from = line.points.at(-1);
      const step = dist(from, p);
      if (step < 1e-3) continue;
      const afford = this.reserves.metresLeft(line.inkId);
      const t = Math.min(1, afford / step);
      line.points.push({ x: from.x + (p.x - from.x) * t, y: from.y + (p.y - from.y) * t });
      line.changed = true;
      if (t < 1) {
        this.reserves.left[line.inkId] = 0;
        this.#finish();
        return;
      }
      this.reserves.spend(line.inkId, step);
    }
  }

  #redraw(line) {
    const { points } = line;
    line.changed = false;
    line.art.setShape({ points, closed: false });
    line.joins = points.length > 2 && loopOf(points, line.ink) !== null;
    this.joinRing.position.set(points[0].x, points[0].y, 3);
  }

  /** Start filling the closed shape under a point. Returns false if there is none. */
  #beginPour(at) {
    for (const stroke of this.strokes) {
      if (!stroke.fill || stroke.fill.share >= 1 || this.reserves.left[stroke.inkId] <= 0) continue;
      const o = stroke.body.translation();
      const cos = Math.cos(stroke.body.rotation());
      const sin = Math.sin(stroke.body.rotation());
      const local = {
        x: (at.x - o.x) * cos + (at.y - o.y) * sin,
        y: (at.y - o.y) * cos - (at.x - o.x) * sin,
      };
      if (!containsPoint(stroke.points, local)) continue;
      stroke.fill.pourAt(local);
      this.#pouring = stroke;
      this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
      return true;
    }
    return false;
  }

  #pour(area) {
    const { fill, inkId, ink, body, art } = this.#pouring;
    const poured = Math.min(area, fill.areaLeft, this.reserves.areaLeft(inkId));
    fill.pour(poured);
    this.reserves.spendOnFill(inkId, poured);
    applyFill(body, fill, ink);
    art.showFill(fill);
    if (poured < area) this.#finish();
  }

  #finish() {
    if (this.#pouring) {
      this.#pouring = null;
      this.#loop.targetTimeScale = 1;
    }
    const line = this.#line;
    if (!line) return;
    this.#line = null;
    this.#loop.targetTimeScale = 1;
    const length = pathLength(line.points);
    if (length < MIN_LENGTH) {
      this.reserves.refund(line.inkId, length);
      line.art.dispose();
      return;
    }
    line.length = length;
    line.shape = shapeStroke(line.points, line.ink);
    line.art.setShape(line.shape);
    if (!this.#tryToSolidify(line)) this.#waiting.push(line);
  }

  /** Give the line a body, unless the player is in the way. It hangs in the air until they move. */
  #tryToSolidify(line) {
    if (this.#touchesPlayer(line.shape)) return false;
    this.#solidify(line);
    return true;
  }

  #solidify({ shape, ink, inkId, art, length }) {
    const { body, points, closed, bend, fill } = createStrokeBody(this.#physics, shape, ink);
    art.setShape({ points, closed });
    this.#physics.track(body, art.group);
    const stroke = { body, art, ink, inkId, closed, points, bend, fill, length, wet: true };
    this.strokes.push(stroke);
    return stroke;
  }

  /** Bend a line under the load it carries, and snap it if that is too much. */
  #flex(stroke, dt) {
    const { changed, snapAt } = stroke.bend.update(dt);
    stroke.flexing = changed;
    stroke.wasFlexing ||= changed;
    if (snapAt >= 0) this.#snap(stroke, snapAt);
  }

  #snap(stroke, at) {
    const { body, ink, inkId, bend } = stroke;
    const origin = body.translation();
    const v = body.linvel();
    const spin = body.angvel();
    const cos = Math.cos(body.rotation());
    const sin = Math.sin(body.rotation());
    const points = bend.points.map((p) => ({
      x: origin.x + p.x * cos - p.y * sin,
      y: origin.y + p.x * sin + p.y * cos,
    }));
    this.#remove(stroke);
    this.strokes.splice(this.strokes.indexOf(stroke), 1);
    this.bits.spray(points[at], ink.line, 9, 5);

    // Leave out the broken point itself, so the two halves don't start inside each other.
    for (const half of [points.slice(0, at), points.slice(at + 1)]) {
      if (pathLength(half) < MIN_LENGTH) continue;
      const art = new StrokeArt(ink);
      this.#view.scene.add(art.group);
      // Snapped pieces are worth nothing, so erasing them gives no refund.
      const piece = this.#solidify({ shape: { points: half, closed: false }, ink, inkId, art, length: 0 });
      piece.wet = false;
      const c = piece.body.translation();
      piece.body.setLinvel({ x: v.x - spin * (c.y - origin.y), y: v.y + spin * (c.x - origin.x) }, true);
      piece.body.setAngvel(spin, true);
    }
  }

  /** Rub out the erasable line nearest to a point. */
  #erase(at) {
    let nearest = null;
    let reach = ERASER_REACH;
    const consider = (item, points) => {
      for (const p of points) {
        const d = dist(p, at);
        if (d < reach) [nearest, reach] = [{ item, points }, d];
      }
    };
    for (const stroke of this.strokes) {
      if (!stroke.ink.erasable) continue;
      const o = stroke.body.translation();
      const cos = Math.cos(stroke.body.rotation());
      const sin = Math.sin(stroke.body.rotation());
      const place = (p) => ({ x: o.x + p.x * cos - p.y * sin, y: o.y + p.x * sin + p.y * cos });
      consider(stroke, stroke.bend.points.map(place));
    }
    for (const line of this.#waiting) if (line.ink.erasable) consider(line, line.shape.points);
    if (!nearest) return;

    const { item, points } = nearest;
    this.reserves.refund(item.inkId, item.length);
    for (let i = 0; i < points.length; i += 2) this.bits.spray(points[i], item.ink.line, 1, 1.5);
    if (item.body) this.#remove(item);
    else item.art.dispose();
    this.strokes = this.strokes.filter((s) => s !== item);
    this.#waiting = this.#waiting.filter((s) => s !== item);
  }

  #touchesPlayer({ points }) {
    const player = this.#getPlayerCollider();
    if (!player) return false;
    const ball = new this.#physics.RAPIER.Ball(LINE_WIDTH / 2);
    return points.some((p) => player.intersectsShape(ball, p, 0));
  }

  #remove({ body, art }) {
    this.#physics.remove(body);
    art.dispose();
  }

  /** Circles the start of the line when letting go would close the shape. */
  #makeJoinRing() {
    const circle = Array.from({ length: 28 }, (_, i) => {
      const t = (i / 28) * Math.PI * 2;
      return { x: Math.cos(t) * 0.26, y: Math.sin(t) * 0.26 };
    });
    const ring = new THREE.Mesh(lineGeometry(circle, 0.05, { closed: true }), lineMaterial(0x4fae4a));
    ring.visible = false;
    this.#view.scene.add(ring);
    return ring;
  }
}
