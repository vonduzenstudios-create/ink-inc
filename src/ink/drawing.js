import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { emit } from '../core/events.js';
import { StrokeArt } from './art.js';
import { axlePoint, pin, toLocal, toWorld, wheelRadius } from './axle.js';
import { moveBack, moveBy } from './bend.js';
import { Bits } from './bits.js';
import { Cords } from './cords.js';
import { Glue } from './glue.js';
import { containsPoint, dist, lineMass, pathLength, unfold } from './geometry.js';
import { InkHud } from './hud.js';
import { BRUSHES, dip, INKS, PENCIL } from './inks.js';
import { byShape, isInside, nearestOn, OVER_LENGTH, runsAlong, split, touches, weightOf, weldsBetween } from './parts.js';
import { Pen } from './pen.js';
import { planWeights } from './plan.js';
import { Reserves } from './reserves.js';
import { Sketch, SKETCH_WIDTH } from './sketch.js';
import { createBody, loopOf, makePart, movePart, shapeStroke, updateMass } from './stroke.js';

const DRAWING_TIME_SCALE = 0.04;
const MIN_STEP = 0.03; // metres the pen moves before the line grows
const MIN_LENGTH = 0.25; // anything shorter is a stray click, and costs nothing
const ERASER_REACH = 0.3;
const PAUSE = 0.12; // seconds the pen rests before ink gathers under it
const POUR_SPEED = 1.3; // square metres per real second while filling a shape
const HOLD_TIME = 0.15; // seconds of holding still before a shape fills or a sketch is inked
const HOLD_REACH = 0.2; // moving further than this in that time starts a line instead

const MAX_STRETCH = 0.3; // metres between a line and what it touched before they no longer join

const SKETCH_REACH = 0.28; // how near a sketch the pen must be held to ink it
const END_REACH = 0.3; // how near the end of a line to start for the line to continue
const SIDE_REACH = 0.1; // how near the edge of any other part of a drawing to start to join it
const MIN_DETAIL = 0.1; // like MIN_LENGTH, for lines that start on a drawing
const WEIGH_EVERY = 0.1; // real seconds between updates of what the sketches would weigh
const INKING_SPEED = 9; // metres per real second while a sketch turns into ink
const INKING_TIME = 1.2; // seconds at most, so long sketches go faster

/**
 * Drawing with the mouse. Ink lines use up a reserve and become physical when the button is
 * released. Pencil lines are free sketches, which the pen can turn into ink.
 */
export class Drawing {
  /** Set to false to stop new lines, such as once the level is won. */
  enabled = true;
  /** Finished drawings that are part of the world. Each is one body, made of one part or more. */
  strokes = [];
  /** Pencil lines. They aren't part of the world. */
  sketches = [];
  /** Where drawings turn around each other: { frame, wheel, anchor, wheelAnchor }. */
  axles = [];

  #physics;
  #view;
  #loop;
  #getPlayerCollider;
  #stepPlayerOver;
  #pens; // one for each brush, because a wider line fits through less
  #selected; // an ink, or 'pencil'
  #ink; // the ink on the brush, which sketches are priced in
  #line = null; // the line being drawn
  #pressed = null; // a press on a sketch or in a closed shape, which may still become a line
  #inking = null; // the sketches being turned into ink: { jobs, held, progress, seconds, all }
  #brushes; // the brushes this level has
  #tools; // what inks with `tool: true` do
  #using = null; // the tool that is on the page now
  #pouring = null; // the closed shape being filled
  #waiting = []; // finished lines that the player is standing in, in groups that turn solid together
  #sinceWeighed = 0; // real seconds
  #saveWorld;
  #before = null; // how everything was when the pen was put down: { left, sketches, putBack }
  #undo = null; // puts everything back to before the last thing that was drawn, or null
  #cursor = null;
  #hover = null;
  #listeners = new AbortController();

  /**
   * @param tools what the inks that are brushed onto the page do: { inkId: (kit) => tool }. The kit
   * is { ink, reserves, scene, physics, drawing }. A tool has these, called with places in the world:
   *   press(at)       the button goes down. Gives false if it can't be used here
   *   move(to)        the mouse moves while the button is down
   *   hold(realDt)    every drawn frame while the button is down
   *   release()       the button is let go. Emits 'paint' if something was brushed on (see events.js)
   * and if it needs them reset(), dispose(), fixedUpdate(dt), render(alpha, realDt), and
   * `slow: false` if time should run on while it is used. It takes its ink from the reserves.
   * save() returns a function that puts back what the tool had on the page.
   * @param saveWorld remembers the whole world for undo(), this drawing included. Returns a
   * function that puts it back
   */
  constructor({
    physics, view, loop, ink, killY, brushes = Object.keys(BRUSHES), getPlayerCollider = () => null, stepPlayerOver = () => {}, onSelect = () => {},
    getMotor, getWeather, getMovers, solids, tools = {}, saveWorld = () => this.save(),
  }) {
    this.#physics = physics;
    this.#view = view;
    this.#loop = loop;
    this.#getPlayerCollider = getPlayerCollider;
    this.#stepPlayerOver = stepPlayerOver;
    this.#saveWorld = saveWorld;
    this.#pens = Object.fromEntries(Object.entries(BRUSHES).map(([id, { width }]) => [id, new Pen(physics, width)]));
    this.killY = killY;
    this.onSelect = onSelect;
    this.reserves = new Reserves(ink);
    this.#brushes = brushes;
    this.bits = new Bits(view.scene);
    this.glue = new Glue({
      ink: { ...INKS.glue, id: 'glue' }, reserves: this.reserves, scene: view.scene, physics,
      getStrokes: () => this.strokes,
      getAxles: () => this.axles,
      onTear: ({ points, ink: { core, line } }) => points.forEach((p, i) => i % 3 || [core, line].forEach((color) => this.bits.spray(p, color, 4, 3))),
    });
    this.cords = new Cords({ physics, scene: view.scene, getStrokes: () => this.strokes, getMotor, getWeather, getMovers, solids, glue: this.glue });
    const first = Object.keys(ink).find((id) => !INKS[id].tool);
    this.#ink = dip(first, brushes.includes('pen') ? 'pen' : brushes[0]);
    this.#tools = Object.fromEntries(
      Object.keys(ink).filter((id) => INKS[id].tool).map((id) => [
        id, id === 'glue' ? this.glue : tools[id]({ ink: { ...INKS[id], id }, reserves: this.reserves, scene: view.scene, physics, drawing: this }),
      ]),
    );
    this.#selected = this.#ink.id;
    this.hud = new InkHud(this.reserves, brushes);
    this.joinRing = this.#makeJoinRing();
    this.liftLabel = makeLabel('ink-lift');
    this.stackLabel = makeLabel('ink-stack');
    this.#listen(view.canvas);
    this.#reportTool();
  }

  #reportTool() {
    const pencil = this.#selected === 'pencil';
    const tool = this.#selected === 'black' ? 'pen' : this.#selected;
    this.onSelect({ tool, width: pencil ? SKETCH_WIDTH : this.#tool ? INKS[tool].width : this.#ink.width });
  }

  /** True if the ink in hand can only fill shapes, not draw lines. */
  get #fillsOnly() {
    return Boolean(INKS[this.#selected]?.fillOnly);
  }

  /** The tool in hand, if the selected ink has one. */
  get #tool() {
    return this.#tools[this.#selected] ?? null;
  }

  /** True while the mouse button is held to draw, fill or ink something. */
  get drawing() {
    return Boolean(this.#using || this.#line || this.#pouring || this.#pressed || this.#inking);
  }

  select(id) {
    if (this.drawing) return;
    // The pen's ink stays on the brush, because sketches are priced in it.
    if (id in this.reserves.capacity) INKS[id].fillOnly || INKS[id].tool || this.#dip(id, this.#ink.brush);
    else if (id !== 'pencil') return;
    this.#selected = id;
    this.#reportTool();
  }

  /** Change how thick ink lines are. Sketches show what they would cost with this brush. */
  selectBrush(id) {
    if (this.drawing || !this.#brushes.includes(id)) return;
    this.#dip(this.#ink.id, id);
    this.#reportTool();
  }

  #stepBrush(by) {
    const ids = this.#brushes;
    this.selectBrush(ids[ids.indexOf(this.#ink.brush) + by]);
  }

  #dip(inkId, brushId) {
    this.#ink = dip(inkId, brushId);
    for (const sketch of this.sketches) sketch.ink = this.#ink;
  }

  /** True if there is something to undo. */
  get canUndo() {
    this.#noteStep();
    return Boolean(this.#undo) && !this.drawing;
  }

  /**
   * Take back the last thing that was drawn, whatever it was drawn with. For ink that puts the whole
   * world back to the moment before. Giving back only the ink would make bridges free, once crossed.
   * Pencil sketches are free anyway, so those just go. Returns false if there is nothing to undo.
   */
  undo() {
    if (!this.canUndo) return false;
    const putBack = this.#undo;
    this.forgetUndo();
    putBack();
    return true;
  }

  /** From now on, nothing that was drawn before can be undone. */
  forgetUndo() {
    this.#before = this.#undo = null;
  }

  /** The pen is about to be used. */
  #startStep() {
    this.#noteStep();
    this.#before = { left: { ...this.reserves.left }, sketches: this.#saveSketches(), putBack: this.#saveWorld() };
  }

  /** Once the pen is up, see whether it did anything that can be undone. */
  #noteStep() {
    if (!this.#before || this.drawing) return;
    const { left, sketches, putBack } = this.#before;
    this.#before = null;
    const hasSpent = Object.keys(left).some((id) => Math.abs(left[id] - this.reserves.left[id]) > 1e-6);
    const isSame = ({ sketch, raw }) => this.sketches.includes(sketch) && sketch.raw.length === raw.length;
    if (hasSpent) this.#undo = putBack;
    else if (sketches.length !== this.sketches.length || !sketches.every(isSame)) this.#undo = () => this.#restoreSketches(sketches);
  }

  #saveSketches() {
    return this.sketches.map((sketch) => ({ sketch, raw: sketch.raw, shape: sketch.shape }));
  }

  #restoreSketches(saved) {
    const now = this.sketches;
    for (const sketch of now) if (!saved.some((s) => s.sketch === sketch)) sketch.dispose();
    this.sketches = saved.map(({ sketch, raw, shape }) => {
      if (!now.includes(sketch) || sketch.raw !== raw) sketch.restore(this.#view.scene, raw, shape);
      sketch.ink = this.#ink;
      return sketch;
    });
  }

  /**
   * Remember everything that was drawn, how it moves, and the ink that is left. Returns a function
   * that puts it back. That gives a function that tells, for a body from back then, which one it is now.
   */
  save() {
    const saved = {
      left: { ...this.reserves.left },
      sketches: this.#saveSketches(),
      strokes: this.strokes.map((stroke) => this.#saveStroke(stroke)),
      axles: this.axles.map((axle) => ({
        axle, at: toWorld(axle.frame.body, axle.anchor), wheelAt: toWorld(axle.wheel.body, axle.wheelAnchor),
      })),
      waiting: this.#waiting.map((lines) => lines.map((line) => ({ line, held: [...line.held] }))),
      tools: Object.values(this.#tools).map((tool) => tool.save?.()),
      cords: this.cords.save(),
    };
    return () => this.#restore(saved);
  }

  #saveStroke(stroke) {
    const { body, bend, parts, welds, glue } = stroke;
    return {
      stroke,
      putBack: this.#physics.save(body),
      pose: { ...body.translation(), angle: body.rotation() },
      motion: { velocity: { ...body.linvel() }, spin: body.angvel(), origin: { ...body.worldCom() }, mass: 1 },
      bent: bend?.save(),
      parts: parts.map((part) => ({ part, state: { ...part }, fill: part.fill?.save(), poured: part.fill?.poured })),
      welds: [...welds],
      glue: [...(glue ?? [])],
    };
  }

  #restore({ left, sketches, strokes, axles, waiting, tools, cords }) {
    for (const putBack of tools) putBack?.();
    const stays = this.#unchanged(strokes, axles);
    // Art that is still needed is used again, because it knows how dry its ink is.
    const needed = new Set([...strokes.flatMap(({ parts }) => parts.map(({ state }) => state.art)), ...waiting.flat().map(({ line }) => line.art)]);
    const putAway = ({ art }) => (needed.has(art) ? art.group.removeFromParent() : art.dispose());
    for (const line of this.#waiting.flat()) putAway(line);
    for (const stroke of this.strokes.filter((s) => !stays.has(s))) {
      this.#forget(stroke);
      stroke.parts.forEach(putAway);
    }

    const now = new Map(strokes.map((saved) => [saved.stroke, stays.has(saved.stroke) ? this.#putBack(saved) : this.#rebuild(saved)]));
    this.strokes = [...now.values()];
    for (const { axle, at, wheelAt } of axles) {
      if (!this.axles.includes(axle)) this.#attach(now.get(axle.frame), now.get(axle.wheel), at, wheelAt);
    }
    this.#waiting = waiting.map((lines) => lines.map(({ line, held }) => this.#hangUp(line, held, now)));
    cords();
    this.#restoreSketches(sketches);
    Object.assign(this.reserves.left, left);
    const bodies = new Map(Array.from(now, ([was, is]) => [was.body.handle, is.body]));
    return (body) => bodies.get(body.handle) ?? body;
  }

  /** The drawings that are still made of the same parts and turn on the same axles. The others have to be built again. */
  #unchanged(strokes, axles) {
    const wereOn = axles.map(({ axle }) => axle);
    const on = (list, stroke) => list.filter(({ frame, wheel }) => frame === stroke || wheel === stroke);
    const stays = new Set(strokes.map(({ stroke }) => stroke).filter((stroke) => {
      const [was, is] = [on(wereOn, stroke), on(this.axles, stroke)];
      return this.strokes.includes(stroke) && was.length === is.length && was.every((axle) => is.includes(axle));
    }));
    // Building one again takes it off its axles, so whatever it was pinned to has to be built again too.
    for (let count = -1; count !== stays.size;) {
      count = stays.size;
      for (const { frame, wheel } of wereOn) if (!stays.has(frame) || !stays.has(wheel)) [frame, wheel].forEach((stroke) => stays.delete(stroke));
    }
    return stays;
  }

  /** Move a drawing back to where it was, with the ink that it had inside. */
  #putBack({ stroke, putBack, bent, parts, glue }) {
    putBack();
    if (parts.some(({ part, poured }) => part.fill && part.fill.poured !== poured)) {
      this.#restoreFills(parts);
      updateMass(stroke);
    }
    stroke.bend?.restore(bent);
    stroke.flexing = stroke.wasFlexing = true; // so that it is drawn again
    const had = stroke.glue ?? new Set();
    if (had.size !== glue.length || !glue.every((patch) => had.has(patch))) {
      this.glue.stick(stroke, glue);
      putBack();
    }
    return stroke;
  }

  /** Build a drawing again that was joined to something, that broke, or that is gone. */
  #rebuild({ pose, motion, bent, parts, welds, glue }) {
    for (const { part, state } of parts) Object.assign(part, state);
    this.#restoreFills(parts);
    for (const { part } of parts) movePart(part, (p) => moveBy(pose, p));
    const stroke = this.#build({ parts: parts.map(({ part }) => part), welds: [...welds] });
    stroke.bend?.restore(bent);
    stroke.flexing = stroke.wasFlexing = true;
    setMotion(stroke, [motion]);
    if (glue.length) this.glue.stick(stroke, glue);
    return stroke;
  }

  #restoreFills(parts) {
    for (const { part, fill } of parts) {
      if (!fill) continue;
      fill();
      part.art.showFill(part.fill);
    }
  }

  /** Put a finished line back that hung in the air because the player was in its way. */
  #hangUp(line, held, now) {
    const { art, shape, points } = line;
    art.clearHubs();
    art.group.position.set(0, 0, 2);
    art.group.rotation.z = 0;
    line.continues &&= now.get(line.continues) ?? line.continues;
    line.start &&= now.get(line.start) ?? line.start;
    art.setShape(line.continues ? { points, closed: false } : shape);
    this.#view.scene.add(art.group);
    // Several lines can share this list.
    line.held.clear();
    for (const [stroke, motion] of held) {
      const is = now.get(stroke);
      if (!is) continue;
      line.held.set(is, motion);
      is.body.setBodyType(this.#physics.RAPIER.RigidBodyType.Fixed, true);
    }
    return line;
  }

  /** Clear the page and refill every reserve. */
  reset() {
    this.forgetUndo();
    this.#dropHeld(this.#line ?? this.#inking);
    this.#line?.art?.dispose();
    this.#line?.sketch?.dispose();
    this.#line = null;
    this.#inking = null;
    this.#using = null;
    for (const tool of Object.values(this.#tools)) tool.reset?.();
    this.cords.clear();
    this.#pouring = null;
    this.#pressed = null;
    this.#loop.targetTimeScale = 1;
    for (const { art } of this.#waiting.flat()) art.dispose();
    this.#waiting = [];
    for (const stroke of [...this.strokes]) this.#remove(stroke);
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
      for (const part of stroke.parts) {
        const points = worldPoints(stroke, part);
        for (let i = 0; i < points.length; i += 3) this.bits.spray(points[i], part.ink.line, 1, 1.5);
      }
      this.#remove(stroke);
      if (stroke === this.#pouring?.stroke) this.#finish();
    }
  }

  /** The same for limp lines. */
  dissolveCords(colliders) {
    for (const { chain, ink } of this.cords.dissolve(colliders)) for (const p of chain.nodes) this.bits.spray(p, ink.line, 1, 1.5);
  }

  /** Width of the thickest drawn loop with this point inside it, or 0. */
  rimAround(at) {
    const loops = this.strokes.flatMap(({ body, parts }) =>
      parts.filter(({ closed, points }) => closed && containsPoint(points, toLocal(body, at))),
    );
    return Math.max(0, ...loops.map(({ ink }) => ink.width));
  }

  /** Remove everything this added to the page, the scene and the world. */
  dispose() {
    this.reset();
    this.#listeners.abort();
    for (const tool of Object.values(this.#tools)) tool.dispose?.();
    this.joinRing.removeFromParent();
    this.liftLabel.remove();
    this.stackLabel.remove();
    this.hud.dispose();
  }

  fixedUpdate(dt) {
    this.#waiting = this.#waiting.filter((lines) => !this.#tryToSolidify(lines));
    for (const stroke of [...this.strokes]) if (stroke.bend) this.#flex(stroke, dt);
    for (const stroke of this.strokes.filter(({ body }) => body.translation().y <= this.killY)) {
      this.#remove(stroke);
      if (stroke === this.#pouring?.stroke) this.#finish();
    }
    this.cords.update(dt, this.killY);
    for (const tool of Object.values(this.#tools)) tool.fixedUpdate?.(dt);
  }

  render(alpha, realDt) {
    if (this.#pressed && (this.#pressed.age += realDt) > HOLD_TIME) this.#beginHold();
    if (this.#line) this.#extend(this.#view.screenToWorld(this.#cursor.x, this.#cursor.y));
    if (this.#pouring) this.#pour(POUR_SPEED * realDt);
    if (this.#inking) this.#inkMore(realDt);
    this.#using?.hold(realDt);
    for (const tool of Object.values(this.#tools)) tool.render?.(alpha, realDt);
    if (this.#line?.art) this.#rest(this.#line, realDt);
    if (this.#line?.changed) this.#redraw(this.#line);
    this.cords.render(alpha, realDt);
    this.#showRing();
    this.#weighSketches(realDt);
    this.#showCosts();
    this.#showLift();
    this.#showStack();
    for (const { parts, bend, flexing, wasFlexing } of this.strokes) {
      for (const part of parts) {
        if (part.wet) part.wet = part.art.dry(realDt);
        if (!bend) continue;
        if (flexing || wasFlexing) showBent(part, bend, alpha);
        if (!part.wet) part.art.showStrain(bend.strainOf(part));
      }
    }
    for (const stroke of this.strokes) stroke.wasFlexing = stroke.flexing;
    this.bits.update(realDt * this.#loop.timeScale);
    this.hud.update({ selected: this.#selected, brush: this.#ink.brush, sketched: this.#sketched, pen: this.drawing ? this.#cursor ?? this.#hover ?? { x: -1, y: -1 } : null });
  }

  #listen(canvas) {
    const { signal } = this.#listeners;
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal });
    on(canvas, 'pointerdown', (e) => {
      if (!this.enabled) return;
      this.#hover = { x: e.clientX, y: e.clientY };
      if (e.button === 2 && !this.drawing) {
        this.#startStep();
        this.#erase(this.#view.screenToWorld(e.clientX, e.clientY));
      }
      if (e.button !== 0 || !e.isPrimary || this.drawing) return;
      canvas.setPointerCapture(e.pointerId);
      this.#cursor = { x: e.clientX, y: e.clientY };
      const at = this.#view.screenToWorld(e.clientX, e.clientY);
      this.#startStep();
      if (this.#tool) this.#use(at);
      else if (!this.#press(at)) this.#begin(at);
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
        this.#using?.move(to);
        if (this.#pressed) this.#dragFromPress(to);
        this.#extend(to);
      }
    });
    on(canvas, 'pointerup', (e) => e.isPrimary && this.#finish());
    on(canvas, 'pointercancel', (e) => e.isPrimary && this.#finish());
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(window, 'blur', () => this.#finish());
    on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // those belong to the browser, or to undo
      const id = [...Object.keys(this.reserves.capacity), 'pencil'][Number(e.key) - 1];
      if (id) this.select(id);
      if (e.code === 'KeyQ') this.#stepBrush(-1);
      if (e.code === 'KeyE') this.#stepBrush(1);
      if (e.code === 'KeyF' && !e.repeat) this.inkAll();
    });
  }

  /** Put the tool in hand on the page. */
  #use(at) {
    if (!this.#tool.press(at)) {
      this.hud.refuse(this.#selected);
      return;
    }
    this.#using = this.#tool;
    if (this.#using.slow !== false) this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
  }

  #begin(at) {
    if (this.#fillsOnly) {
      this.hud.refuse(this.#selected);
      return;
    }
    const pencil = this.#selected === 'pencil';
    const ink = this.#ink;
    if (!pencil && this.reserves.left[ink.id] <= 0) return;
    if (!pencil && ink.limp) {
      this.#beginLimp(at);
      return;
    }
    // A sketch can continue another sketch. Anything can start on a finished drawing.
    const old = pencil ? this.#sketchEnd(at) : null;
    const anchor = old ? null : this.#anchorAt(at);
    const line = { ink, points: [], base: old?.path ?? [], start: anchor?.stroke, held: new Map(), changed: true, joins: false };
    const tip = old?.path.at(-1) ?? anchor?.at;
    // The line it continues usually rests on something, so lift the pen clear of that first.
    const start = this.#pens[ink.brush].findStart(tip ?? at, this.#blocks);
    if (!start) return;
    if (tip && tip !== start) line.points.push(tip);
    line.points.push(start);
    if (pencil) {
      line.sketch = old?.sketch ?? new Sketch({ scene: this.#view.scene, ink });
      this.sketches = this.sketches.filter((sketch) => sketch !== line.sketch);
    } else {
      line.art = this.#wetArt(ink);
      if (anchor) {
        this.#hold(line, anchor.stroke);
        this.#continue(line, anchor);
      }
    }
    this.#line = line;
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
  }

  /** Start a limp line, tied to whatever is under the pen. It isn't solid, so it joins nothing. */
  #beginLimp(at) {
    const ink = this.#ink;
    const tie = this.cords.tieAt(at, ink);
    const start = this.#pens[ink.brush].findStart(tie ? this.cords.placeOf(tie) : at, this.#blocks);
    if (!start) return;
    const art = this.#wetArt(ink);
    this.#line = { ink, art, points: [start], base: [], held: new Map(), changed: true, joins: false, tie };
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
  }

  /** What the end of a limp line would be tied to if it were let go here. */
  #endTie({ ink, points }) {
    return this.cords.tieAt(points.at(-1), { width: ink.width, from: points[0] });
  }

  /** Let go of a limp line, tied to what is at its ends now. */
  #hang(line) {
    const { points, ink, art } = line;
    const ties = [line.tie ?? this.cords.tieAt(points[0], ink), this.#endTie(line)];
    this.cords.add({ points, ink, art, ties });
  }

  /**
   * Whether a line can't pass a collider. It can pass finished drawings, which it then joins,
   * and the player, so that they can draw a loop around themselves.
   */
  #blocks = (collider) => {
    if (collider.handle === this.#getPlayerCollider()?.handle) return false;
    const handle = collider.parent()?.handle;
    return !this.strokes.some(({ body }) => body.handle === handle);
  };

  /**
   * The spot on a finished drawing that is near enough for a line of this ink to start from.
   * Ends reach further than the rest, and are given a `path` that leads up to them.
   */
  #anchorAt(at) {
    let best = null;
    let nearest = Infinity;
    for (const stroke of this.strokes) {
      for (const part of stroke.parts) {
        const points = worldPoints(stroke, part);
        const side = nearestOn({ points, closed: part.closed }, at);
        if (side.d < part.ink.width / 2 + SIDE_REACH && side.d < nearest) {
          nearest = side.d;
          best = { stroke, part, at: side.at };
        }
        if (part.closed) continue;
        for (const path of [points, [...points].reverse()]) {
          const d = dist(path.at(-1), at);
          // Near an end, that wins over the line right beside it.
          if (d > END_REACH || d - SIDE_REACH >= nearest) continue;
          nearest = d - SIDE_REACH;
          best = { stroke, part, at: path.at(-1), path };
        }
      }
    }
    return best;
  }

  /** Going on from the end of a single line of the same ink makes it longer, and it can become a loop. */
  #continue(line, { stroke, part, path }) {
    if (!path || stroke.parts.length > 1 || part.ink.id !== line.ink.id || part.ink.brush !== line.ink.brush) return;
    line.base = path;
    line.continues = stroke;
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

  /** Hold a drawing still while a line is being joined to it. */
  #hold(line, stroke) {
    if (line.held.has(stroke)) return;
    const { body } = stroke;
    line.held.set(stroke, { velocity: body.linvel(), spin: body.angvel() });
    body.setBodyType(this.#physics.RAPIER.RigidBodyType.Fixed, true);
  }

  #dropHeld(line) {
    for (const [stroke, { velocity, spin }] of line?.held ?? []) {
      if (!this.strokes.includes(stroke)) continue;
      if (stroke.glue) continue;
      stroke.body.setBodyType(this.#physics.RAPIER.RigidBodyType.Dynamic, true);
      stroke.body.setLinvel(velocity, true);
      stroke.body.setAngvel(spin, true);
    }
    line?.held?.clear();
  }

  /** Hold whatever the newest bit of a line touches, except wheels, which may only get an axle. */
  #holdTouched(line, from) {
    const points = line.points.slice(from);
    for (const stroke of this.strokes) {
      if (!stroke.wheel && !line.held.has(stroke) && isTouched(stroke, points, line.ink)) this.#hold(line, stroke);
    }
  }

  #extend(to) {
    const line = this.#line;
    if (!line || dist(line.points.at(-1), to) < MIN_STEP) return;
    const known = line.points.length;
    for (const p of this.#pens[line.ink.brush].move(line.points.at(-1), to, this.#blocks)) {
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
    if (!line.sketch && !line.ink.limp) this.#holdTouched(line, known);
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
    // The colour tells what it is going to be.
    if (line.art && line.ink.limp) line.art.tint(this.cords.coreOf(line.points, [line.tie, this.#endTie(line)]));
    line.joins = !line.art?.ink.limp && path.length > 2 && loopOf(path) !== null;
    line.stack = line.art && !line.joins && !line.ink.limp ? this.#stackUnder(line) : 1;
  }

  /** How many times as strong the line under the pen gets: 2 while it goes over one of its own kind. */
  #stackUnder({ ink, base, points }) {
    const last = firstBit([...points].reverse());
    if (pathLength(last) < OVER_LENGTH) return 1;
    // What this line has drawn already counts as well, once the pen has turned back on it.
    const before = unfold(points, ink.width).slice(0, -1).map((piece) => ({ points: piece, ink }));
    const below = this.strokes.flatMap((stroke) => stroke.parts.filter(({ closed }) => !closed).map((part) => inWorld(stroke, part)));
    const along = [...before, ...below].filter((part) => part.points.length > 1 && runsAlong(last, ink, part));
    return along.reduce((sum, part) => sum + part.ink.strength / ink.strength, 1);
  }

  #showStack() {
    const stack = this.#line?.stack ?? 1;
    this.stackLabel.hidden = stack === 1;
    if (stack === 1) return;
    this.stackLabel.textContent = `${Number(stack.toFixed(1))}× as strong`;
    const { x, y } = this.#cursor;
    this.stackLabel.style.transform = `translate(${x}px, ${y}px) translate(-50%, 28px)`;
  }

  /** Circles the start of a line that would close if let go, or the spot a new line would join. */
  #showRing() {
    let at = null;
    const limp = this.#selected !== 'pencil' && !this.#tool && this.#ink.limp;
    if (this.#line?.joins) [at] = this.#path(this.#line);
    else if (this.#line?.art && limp) {
      const tie = pathLength(this.#line.points) > MIN_LENGTH && this.#endTie(this.#line);
      if (tie) at = this.cords.placeOf(tie);
    }
    else if (!this.drawing && this.enabled && this.#hover && !this.#fillsOnly && !this.#tool) {
      const cursor = this.#view.screenToWorld(this.#hover.x, this.#hover.y);
      const sketch = this.#selected === 'pencil' && this.#sketchEnd(cursor);
      const tie = limp && this.cords.tieAt(cursor, this.#ink);
      if (tie) at = this.cords.placeOf(tie);
      else if (!limp) at = sketch ? sketch.path.at(-1) : this.#anchorAt(cursor)?.at;
    }
    this.joinRing.visible = Boolean(at);
    if (at) this.joinRing.position.set(at.x, at.y, 3);
  }

  /** Tell each sketch what it would weigh in ink. What it touches can move, so this goes on after it is drawn. */
  #weighSketches(realDt) {
    this.#sinceWeighed += realDt;
    if (this.#inking || this.#sinceWeighed < WEIGH_EVERY) return;
    this.#sinceWeighed = 0;
    const current = this.#line?.sketch;
    const sketches = current?.raw ? [...this.sketches, current] : this.sketches;
    const weights = planWeights(this.#physics, sketches, (line) => this.#meets(line).joins);
    for (const sketch of sketches) sketch.weight = weights.get(sketch) ?? null;
  }

  #showCosts() {
    for (const sketch of this.sketches) {
      // While it is being inked, its ink has already been taken out of the reserve.
      const paid = this.#inking?.jobs.some((job) => job.sketch === sketch) ? Infinity : 0;
      sketch.updateLabel(this.#view, this.reserves.left[sketch.ink.id] + paid);
    }
    const { sketch, points, ink } = this.#line ?? {};
    if (sketch?.raw) sketch.updateLabel(this.#view, this.reserves.left[ink.id], points.at(-1));
  }

  /**
   * While helium goes in, tell how much more the drawing could carry, or how much too heavy it is.
   * While glue is brushed on, tell how much it will hold.
   */
  #showLift() {
    const { promise } = this.glue;
    if (promise) {
      this.liftLabel.hidden = false;
      this.liftLabel.textContent = `holds ${promise.kg} kg`;
      this.#placeLiftLabel(true);
      return;
    }
    const { stroke, ink } = this.#pouring ?? {};
    this.liftLabel.hidden = !ink?.lift;
    if (!ink?.lift) return;
    const lift = stroke.parts.reduce((sum, { fill }) => sum + (fill?.lift?.kg ?? 0), 0);
    const spare = Math.round(lift - weightOf(stroke));
    this.liftLabel.textContent = spare > 0 ? `lifts ${spare} kg` : `${-spare} kg too heavy`;
    this.#placeLiftLabel(spare > 0);
  }

  #placeLiftLabel(rises) {
    this.liftLabel.classList.toggle('rises', rises);
    const { x, y } = this.#cursor;
    this.liftLabel.style.transform = `translate(${x}px, ${y}px) translate(-50%, 28px)`;
  }

  /** Handle a press on a sketch, or inside a closed shape with room for ink. False if neither. */
  #press(at) {
    if (this.#selected === 'pencil') return false;
    const sketch = this.#nearestSketch(at, SKETCH_REACH);
    const limp = this.#ink.limp && !this.#fillsOnly;
    const inside = limp ? null : this.#fillableAt(at);
    if (!sketch && !inside) return false;
    this.#pressed = { sketch, inside, at, age: 0 };
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
    return true;
  }

  /** The closed shape around a point that has room for ink, and the point as that shape sees it. */
  #fillableAt(at) {
    for (const stroke of this.strokes) {
      for (const part of stroke.parts) {
        const ink = this.#fillsOnly ? dip(this.#selected, part.ink.brush) : part.ink;
        if (!part.fill?.takes(ink) || this.reserves.left[ink.id] <= 0) continue;
        const onBody = toLocal(stroke.body, at);
        const local = stroke.bend ? moveBack(stroke.bend.poseOf(part), onBody) : onBody;
        if (containsPoint(part.points, local)) return { stroke, part, ink, local };
      }
    }
    return null;
  }

  /** Dragging out of a press draws a line. */
  #dragFromPress(to) {
    const { at } = this.#pressed;
    if (dist(at, to) < HOLD_REACH) return;
    this.#pressed = null;
    this.#loop.targetTimeScale = 1;
    this.#begin(at);
  }

  #beginHold() {
    const { sketch, inside } = this.#pressed;
    this.#pressed = null;
    if (sketch) {
      this.#beginInking([sketch]);
      return;
    }
    this.#pouring = inside;
  }

  /** What inking every finished sketch would cost, and whether there is enough ink. */
  get #sketched() {
    if (!this.sketches.length || this.#inking) return null;
    const cost = this.sketches.reduce((sum, sketch) => sum + sketch.cost, 0);
    return { cost, enough: cost <= this.reserves.left[this.#ink.id] + 1e-6 };
  }

  /** Turn every sketch into ink at once. They all turn solid at the same moment, or none do. */
  inkAll() {
    if (!this.enabled || this.drawing || !this.sketches.length) return;
    if (!this.#sketched.enough) {
      this.hud.refuseInkAll();
      return;
    }
    this.#startStep();
    this.#loop.targetTimeScale = DRAWING_TIME_SCALE;
    this.#beginInking(this.sketches, { all: true });
  }

  /** Start turning sketches into ink, if there is enough ink and nothing is in the way. */
  #beginInking(sketches, { all = false } = {}) {
    const isClear = ({ raw, ink }) => raw.every((p) => this.#pens[ink.brush].fits(p, this.#blocks));
    const cost = sketches.reduce((sum, sketch) => sum + sketch.cost, 0);
    const refused = cost > this.reserves.left[this.#ink.id] + 1e-6 ? sketches : sketches.filter((s) => !isClear(s));
    if (refused.length) {
      for (const sketch of refused) sketch.refuse();
      this.#loop.targetTimeScale = 1;
      return;
    }
    const held = new Map();
    const jobs = sketches.map((sketch) => ({ sketch, line: this.#lineFrom(sketch, held) }));
    const longest = Math.max(...sketches.map(({ length }) => length));
    this.#inking = { jobs, held, all, progress: 0, seconds: Math.min(INKING_TIME, longest / INKING_SPEED) };
  }

  /** The line that a sketch turns into. Whatever it touches is held still from now on. */
  #lineFrom(sketch, held) {
    const { raw, ink } = sketch;
    const line = { ink, points: raw, base: [], held };
    if (ink.limp) return line;
    this.#holdTouched(line, 0);
    // Going on from an end works from either end of the sketch.
    for (const path of [raw, [...raw].reverse()]) {
      const anchor = this.#anchorAt(path[0]);
      if (!held.has(anchor?.stroke) || dist(anchor.at, path[0]) > ink.width) continue;
      this.#continue(line, anchor);
      if (!line.continues) continue;
      line.points = path;
      sketch.set(path, sketch.shape);
      break;
    }
    return line;
  }

  #inkMore(realDt) {
    const { jobs, progress, seconds } = this.#inking;
    const next = Math.min(1, progress + realDt / seconds);
    this.#inking.progress = next;
    for (const { sketch } of jobs) {
      this.reserves.spend(sketch.ink, (next - progress) * sketch.length);
      sketch.showInked(next * sketch.length);
    }
    if (next < 1) return;

    this.#inking = null;
    this.#loop.targetTimeScale = 1;
    // Pay for the lines one after another, so that each is recorded with its own cost.
    for (const { sketch } of jobs) this.reserves.refund(sketch.ink, sketch.length);
    const lines = jobs.flatMap(({ sketch, line }) => {
      this.#removeSketch(sketch);
      line.art = this.#wetArt(line.ink);
      if (!line.ink.limp) return this.#present(line);
      this.reserves.spend(sketch.ink, sketch.length);
      emit('line', line);
      return [line];
    });
    const solid = lines.filter(({ ink }) => !ink.limp);
    if (solid.length) this.#solidifySoon(solid);
    for (const line of lines) if (line.ink.limp) this.#hang(line);
  }

  /** Letting go early leaves the sketch as it was and gives the ink back. */
  #stopInking() {
    const { jobs, progress } = this.#inking;
    for (const { sketch } of jobs) {
      this.reserves.refund(sketch.ink, progress * sketch.length);
      sketch.showInked(0);
    }
    this.#dropHeld(this.#inking);
    this.#inking = null;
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
    const { stroke, part, ink } = this.#pouring;
    const { fill, art } = part;
    const poured = Math.min(area, fill.areaLeft, this.reserves.areaLeft(ink));
    fill.pour(poured, ink);
    this.reserves.spendOnFill(ink, poured);
    updateMass(stroke);
    art.showFill(fill);
    if (poured < area) this.#finish();
  }

  #finish() {
    // Only inking a single sketch needs the button to be held.
    if (this.#inking?.all) return;
    if (this.#using) {
      const tool = this.#using;
      this.#using = null;
      this.#loop.targetTimeScale = 1;
      tool.release();
      return;
    }
    if (this.#pouring || this.#pressed || this.#inking) {
      if (this.#inking) this.#stopInking();
      if (this.#pouring) emit('pour', { part: this.#pouring.part, ink: this.#pouring.ink, at: this.#pouring.local });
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
    if (length < (line.start ? MIN_DETAIL : MIN_LENGTH)) {
      this.reserves.refund(line.ink, length);
      line.art.dispose();
      this.#dropHeld(line);
      return;
    }
    if (line.ink.limp) {
      emit('line', line);
      this.#hang(line);
      return;
    }
    this.reserves.refund(line.ink, length);
    this.#solidifySoon(this.#present(line));
  }

  #wetArt(ink) {
    const art = new StrokeArt(ink);
    art.dry(0);
    this.#view.scene.add(art.group);
    return art;
  }

  /**
   * Pay for a finished ink line, announce it and show its final shape. Returns the lines it makes:
   * one more each time the pen went back over it, because lines on top of each other are stronger.
   */
  #present(line) {
    // Going back over a line from its end draws on top of it, instead of making it longer.
    if (line.continues && runsAlong(firstBit(line.points), line.ink, { points: line.base, ink: line.ink })) {
      line.base = [];
      line.continues = null;
    }
    const [first, ...others] = loopOf(this.#path(line)) ? [line.points] : unfold(line.points, line.ink.width);
    line.points = first;
    const { ink, held } = line;
    const lines = [line, ...others.map((points) => ({ ink, held, points, base: [], art: this.#wetArt(ink) }))];
    for (const one of lines) {
      this.reserves.spend(ink, pathLength(one.points));
      emit('line', one);
      one.shape = shapeStroke(this.#path(one));
      // Until it is solid, a continued line shows only its new part. The old part is still there.
      one.art.setShape(one.continues ? { points: one.points, closed: false } : one.shape);
    }
    return lines;
  }

  #solidifySoon(lines) {
    if (!this.#tryToSolidify(lines)) this.#waiting.push(lines);
  }

  /**
   * Make finished lines part of the world, all at once, unless the player is in the way. They
   * step up onto a line that only crosses their feet. Any others hang in the air until they move.
   */
  #tryToSolidify(lines) {
    const blocking = lines.filter((line) => this.#touchesPlayer(line));
    // The player's collider follows at the next physics step, so try again after that.
    for (const { shape, ink } of blocking) this.#stepPlayerOver(shape.points, ink.width / 2);
    if (blocking.length) return false;
    // Wheels come first, so that a line through them can be their axle.
    for (const line of [...lines].sort(byShape)) this.#solidify(line, lines);
    return true;
  }

  /** Give a line a body, or join it to what it touches. `together` lists the lines that turn solid with it. */
  #solidify(line, together) {
    const { points, ink, art } = line;
    const continues = this.strokes.includes(line.continues) ? line.continues : null;
    // The line it continued may be gone by now, such as into a stain.
    const shape = line.continues && !continues ? shapeStroke(points) : line.shape;
    const { joins, axles } = this.#meets(line);
    const ignored = [...joins, ...axles.map(({ wheel }) => wheel)].map(({ body }) => body);
    // The physics engine can't find things that turned solid in this same moment.
    const isHolding = together.some((other) => other !== line && isInside(other, line));
    const part = makePart(this.#physics, shape, ink, ignored, isHolding);
    Object.assign(part, { art, wet: true });

    const welds = [];
    const joined = joins.filter((stroke) => {
      if (stroke === continues) return true;
      const found = weldTo(stroke, part);
      welds.push(...found);
      return found.length;
    });
    const stuck = joined.flatMap(({ glue }) => [...(glue ?? [])]);
    const stroke = this.#merge(joined, part, welds, { line, continues });
    this.glue.stick(stroke, [...stuck, ...this.glue.under(stroke, part)]);
    this.#dropHeld(line);
    for (const { wheel, at } of axles) this.#attach(stroke, wheel, at);
  }

  /** What a finished line does to each drawing it touches: join it, or go through it as an axle. */
  #meets({ points, ink, start, continues }) {
    let joins = this.strokes.filter((stroke) => stroke === continues || isTouched(stroke, points, ink));
    let axles = [];
    for (const wheel of joins) {
      const at = wheel.wheel && axlePoint(points, wheel);
      if (at) axles.push({ wheel, at });
    }
    joins = joins.filter((stroke) => !axles.some(({ wheel }) => wheel === stroke));
    // A line can't join both a wheel and the frame that it turns on, or the wheel would be stuck.
    for (const { frame, wheel } of this.axles) {
      if (!joins.includes(frame)) continue;
      axles = axles.filter((axle) => axle.wheel !== wheel);
      if (joins.includes(wheel)) joins = joins.filter((stroke) => stroke !== (wheel === start ? frame : wheel));
    }
    return { joins, axles };
  }

  /** Make one drawing out of several and a new part. A continued line is replaced by the new part. */
  #merge(joined, part, welds, { line, continues }) {
    const motions = joined.map((stroke) => {
      const { velocity, spin } = line.held.get(stroke) ?? { velocity: stroke.body.linvel(), spin: stroke.body.angvel() };
      return { velocity, spin, origin: stroke.body.translation(), mass: weightOf(stroke) };
    });
    const axles = this.#axlesOf(joined);
    const parts = [];
    for (const stroke of joined) {
      if (stroke === continues) {
        this.#remove(stroke);
        continue;
      }
      parts.push(...stroke.parts);
      welds.push(...stroke.welds);
      this.#takeApart(stroke);
    }
    const merged = this.#build({ parts: [...parts, part], welds });
    setMotion(merged, motions);
    for (const { frame, wheel, at, wheelAt } of axles) {
      this.#attach(joined.includes(frame) ? merged : frame, joined.includes(wheel) ? merged : wheel, at, wheelAt);
    }
    return merged;
  }

  /** The axles of some drawings, with the places in the world where they are pinned. */
  #axlesOf(strokes) {
    return this.axles
      .filter(({ frame, wheel }) => strokes.includes(frame) !== strokes.includes(wheel))
      .map(({ frame, wheel, anchor, wheelAnchor }) => ({
        frame,
        wheel,
        at: toWorld(frame.body, anchor),
        wheelAt: toWorld(wheel.body, wheelAnchor),
      }));
  }

  /** Take a drawing out of the world but keep its parts, placed where they were in the world. */
  #takeApart(stroke) {
    for (const part of stroke.parts) {
      const points = worldPoints(stroke, part);
      movePart(part, (p) => toWorld(stroke.body, stroke.bend ? moveBy(stroke.bend.poseOf(part), p) : p));
      part.points = points; // each piece of a line may have bent differently
      part.art?.group.removeFromParent();
    }
    this.#forget(stroke);
  }

  /** Put parts that are placed in the world together as one drawing. */
  #build({ parts, welds }) {
    const { body, bend } = createBody(this.#physics, parts, welds);
    const group = new THREE.Group();
    group.position.z = 2;
    for (const part of parts) {
      part.art ??= new StrokeArt(part.ink);
      const { art, fill } = part;
      art.clearHubs();
      art.setShape(part, { local: true });
      if (fill) art.showFill(fill);
      art.group.position.set(0, 0, 0);
      art.group.rotation.z = 0;
      group.add(art.group);
    }
    this.#view.scene.add(group);
    this.#physics.track(body, group);
    const stroke = { body, bend, parts, welds, group, wheel: findWheel(parts) };
    this.strokes.push(stroke);
    if (parts.includes(this.#pouring?.part)) this.#pouring.stroke = stroke;
    return stroke;
  }

  #attach(frame, wheel, at, wheelAt) {
    const { anchor, wheelAnchor } = pin(this.#physics, frame.body, wheel.body, at, wheelAt);
    this.axles.push({ frame, wheel, anchor, wheelAnchor });
    frame.bend?.addAxle(anchor);
    const gap = (part) => nearestOn(part, anchor).d;
    frame.parts.reduce((a, b) => (gap(b) < gap(a) ? b : a)).art.addHub(anchor);
    frame.group.position.z = 2.1; // in front of its wheels
  }

  /** Bend a drawing under the load it carries, and snap it if that is too much. */
  #flex(stroke, dt) {
    const { changed, snapped } = stroke.bend.update(dt);
    stroke.flexing = changed;
    stroke.wasFlexing ||= changed;
    if (snapped) this.#snap(stroke, snapped);
  }

  #snap(stroke, hinge) {
    const { body, bend, parts, welds } = stroke;
    const motion = { velocity: body.linvel(), spin: body.angvel(), origin: body.translation(), mass: 1 };
    const at = toWorld(body, moveBy(bend.poseOf(hinge.part, 1, hinge.point), hinge.at));
    const { line: color } = hinge.part.ink;
    const axles = this.#axlesOf([stroke]);
    this.#takeApart(stroke);
    this.bits.spray(at, color, 9, 5);
    emit('snap', { ...at, color });

    const groups = split(parts, welds, bend.sidesOf(hinge));
    const pieces = groups.map((group) => this.#build(group));
    for (const { art } of parts) if (!groups.some((g) => g.parts.some((part) => part.art === art))) art.dispose();
    for (const piece of pieces) {
      setMotion(piece, [motion]);
      if (stroke.glue) this.glue.stick(piece, [...stroke.glue]);
    }
    // Each wheel stays on the piece that its axle went through.
    const nearest = (p) => {
      const gap = (piece) => Math.min(...piece.parts.map((part) => nearestOn(part, toLocal(piece.body, p)).d));
      return pieces.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    };
    if (!pieces.length) return;
    for (const axle of axles) {
      if (axle.frame === stroke) this.#attach(nearest(axle.at), axle.wheel, axle.at, axle.wheelAt);
      else this.#attach(axle.frame, nearest(axle.wheelAt), axle.at, axle.wheelAt);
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

  #touchesPlayer({ shape, ink }) {
    const player = this.#getPlayerCollider();
    if (!player) return false;
    const ball = new this.#physics.RAPIER.Ball(ink.width / 2);
    return shape.points.some((p) => player.intersectsShape(ball, p, 0));
  }

  /** Take a drawing out of the world for good. */
  #remove(stroke) {
    this.#forget(stroke);
    for (const { art } of stroke.parts) art.dispose();
  }

  #forget(stroke) {
    this.#physics.remove(stroke.body);
    stroke.group.removeFromParent();
    this.strokes = this.strokes.filter((s) => s !== stroke);
    this.axles = this.axles.filter(({ frame, wheel }) => frame !== stroke && wheel !== stroke);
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

function makeLabel(name) {
  const label = document.createElement('div');
  label.className = `ink-cost ${name}`;
  label.hidden = true;
  document.body.append(label);
  return label;
}

/** The start of a path, just long enough to tell whether it runs along another line. */
function firstBit(points) {
  let length = 0;
  const end = points.findIndex((p, i) => i > 0 && (length += dist(points[i - 1], p)) >= OVER_LENGTH);
  return end < 0 ? points : points.slice(0, end + 1);
}

/** Where the points of a part are in the world, as it is bent now. */
function worldPoints({ body, bend }, part) {
  return (bend?.pointsOf(part) ?? part.points).map((p) => toWorld(body, p));
}

const inWorld = (stroke, part) => ({ ...part, points: worldPoints(stroke, part) });

const isTouched = (stroke, points, ink) => stroke.parts.some((part) => touches(points, ink, inWorld(stroke, part)));

/** Welds from a new part to a drawing in the world. */
function weldTo(stroke, part) {
  const places = stroke.parts.map((other) => ({ other, there: inWorld(stroke, other) }));
  const welds = places.flatMap(({ other, there }) => weldsBetween(part, there).map((weld) => ({ ...weld, b: other })));
  if (welds.length) return welds;
  // Smoothing the line or closing a loop can pull it just clear of what it touched.
  let best = { d: MAX_STRETCH };
  for (const { other, there } of places) {
    part.points.forEach((p, i) => {
      const { d, i: j } = nearestOn(there, p);
      if (d < best.d) best = { d, weld: { a: part, b: other, over: false, pairs: [[i, j]] } };
    });
  }
  return best.weld ? [best.weld] : [];
}

/** Let a new drawing move on like the ones it came from, by their weight. */
function setMotion({ body }, motions) {
  const total = motions.reduce((sum, { mass }) => sum + mass, 0);
  if (!total) return;
  const c = body.translation();
  const sum = { x: 0, y: 0, spin: 0 };
  for (const { velocity: v, spin, origin, mass } of motions) {
    sum.x += (mass / total) * (v.x - spin * (c.y - origin.y));
    sum.y += (mass / total) * (v.y + spin * (c.x - origin.x));
    sum.spin += (mass / total) * spin;
  }
  body.setLinvel({ x: sum.x, y: sum.y }, true);
  body.setAngvel(sum.spin, true);
}

/** The round shape that makes a drawing a wheel, if nothing sticks out of it, or null. */
function findWheel(parts) {
  for (const { points, fill, ink } of parts) {
    const radius = fill ? wheelRadius(points) : 0;
    if (!radius) continue;
    const { centre } = lineMass(points, ink.width, true);
    if (parts.every((part) => part.points.every((p) => dist(p, centre) < radius * 1.3))) return { radius, centre };
  }
  return null;
}

function showBent(part, bend, alpha) {
  if (!part.closed) {
    part.art.setShape({ points: bend.pointsOf(part, alpha), closed: false });
    return;
  }
  const { x, y, angle } = bend.poseOf(part, alpha);
  part.art.group.position.set(x, y, 0);
  part.art.group.rotation.z = angle;
}
