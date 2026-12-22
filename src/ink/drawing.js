import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { StrokeArt } from './art.js';
import { containsPoint, dist, findLoop, pathLength, resample } from './geometry.js';
import { InkHud } from './hud.js';
import { INKS, LINE_WIDTH } from './inks.js';
import { Pen } from './pen.js';
import { Reserves } from './reserves.js';
import { createStrokeBody, shapeStroke } from './stroke.js';

const DRAWING_TIME_SCALE = 0.04;
const MIN_STEP = 0.03; // metres the pen moves before the line grows
const MIN_LENGTH = 0.25; // anything shorter is a stray click, and costs nothing

/** Drawing with the mouse. Lines use up ink and become physical when the button is released. */
export class Drawing {
  /** Finished drawings that are part of the world. */
  strokes = [];

  #physics;
  #view;
  #loop;
  #getPlayerCollider;
  #pen;
  #selected;
  #line = null; // the line being drawn
  #waiting = []; // finished lines that the player is standing in
  #cursor = null;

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
    this.#listen(view.canvas);
  }

  get drawing() {
    return this.#line !== null;
  }

  select(id) {
    if (!this.drawing && id in this.reserves.capacity) this.#selected = id;
  }

  /** Clear the page and refill every reserve. */
  reset() {
    this.#line?.art.dispose();
    this.#line = null;
    this.#loop.targetTimeScale = 1;
    for (const { art } of this.#waiting) art.dispose();
    this.#waiting = [];
    for (const stroke of this.strokes) this.#remove(stroke);
    this.strokes = [];
    this.reserves.refill();
  }

  fixedUpdate() {
    this.#waiting = this.#waiting.filter((line) => !this.#tryToSolidify(line));
    this.strokes = this.strokes.filter((stroke) => {
      if (stroke.body.translation().y > this.killY) return true;
      this.#remove(stroke);
      return false;
    });
  }

  render(_alpha, realDt) {
    if (this.#line) this.#extend(this.#view.screenToWorld(this.#cursor.x, this.#cursor.y));
    if (this.#line?.changed) this.#redraw(this.#line);
    this.joinRing.visible = this.#line?.joins ?? false;
    for (const stroke of this.strokes) if (stroke.wet) stroke.wet = stroke.art.dry(realDt);
    this.hud.update(this.#selected, this.drawing);
  }

  #listen(canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || this.drawing) return;
      canvas.setPointerCapture(e.pointerId);
      this.#cursor = { x: e.clientX, y: e.clientY };
      this.#begin(this.#view.screenToWorld(e.clientX, e.clientY));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!e.isPrimary || !this.drawing) return;
      // Browsers merge quick mouse moves into one event. Unpack them to keep curves round.
      const moves = e.getCoalescedEvents?.() ?? [];
      for (const { clientX, clientY } of moves.length ? moves : [e]) {
        this.#cursor = { x: clientX, y: clientY };
        this.#extend(this.#view.screenToWorld(clientX, clientY));
      }
    });
    canvas.addEventListener('pointerup', (e) => e.isPrimary && this.#finish());
    canvas.addEventListener('pointercancel', (e) => e.isPrimary && this.#finish());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => this.#finish());
    window.addEventListener('keydown', (e) => {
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
    const spacing = 0.06;
    line.joins = points.length > 2 && findLoop(resample(points, spacing), spacing) !== null;
    this.joinRing.position.set(points[0].x, points[0].y, 3);
  }

  #finish() {
    const line = this.#line;
    if (!line) return;
    this.#line = null;
    this.#loop.targetTimeScale = 1;
    const length = pathLength(line.points);
    if (length < MIN_LENGTH) {
      this.reserves.spend(line.inkId, -length);
      line.art.dispose();
      return;
    }
    line.shape = shapeStroke(line.points);
    line.art.setShape(line.shape);
    if (!this.#tryToSolidify(line)) this.#waiting.push(line);
  }

  /** Give the line a body, unless the player is in the way. It hangs in the air until they move. */
  #tryToSolidify({ shape, ink, inkId, art }) {
    if (this.#touchesPlayer(shape)) return false;
    const { body, points, closed } = createStrokeBody(this.#physics, shape, ink);
    art.setShape({ points, closed });
    this.#physics.track(body, art.group);
    this.strokes.push({ body, art, inkId, closed, wet: true });
    return true;
  }

  #touchesPlayer({ points, closed }) {
    const player = this.#getPlayerCollider();
    if (!player) return false;
    if (closed && containsPoint(points, player.translation())) return true;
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
