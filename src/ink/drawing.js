import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { emit } from '../core/events.js';
import { StrokeArt } from './art.js';
import { axlePoint, movePin, pin, toLocal, toWorld, wheelCentre, wheelRadius } from './axle.js';
import { moveBack, moveBy } from './bend.js';
import { Bits } from './bits.js';
import { readContacts } from './contacts.js';
import { Cords } from './cords.js';
import { brushOf, cutDrawing, erasedFromParts, gapToBrush } from './cut.js';
import { Eraser, ERASER_WIDTH } from './eraser.js';
import { Glue } from './glue.js';
import { containsPoint, dist, lineMass, pathLength, unfold } from './geometry.js';
import { InkHud } from './hud.js';
import { BRUSHES, dip, INKS, PENCIL, penInk, toolOf } from './inks.js';
import { FilingsArt } from './filingsArt.js';
import { Magnets } from './magnets.js';
import { drawsLines, isPlanner, keyOf, MouseTools, toolsOf } from './mouseTools.js';
import { byShape, isInside, nearestOn, OVER_LENGTH, runsAlong, split, touches, weightOf, weldsBetween } from './parts.js';
import { Pen } from './pen.js';
import { spotsAlong } from './poles.js';
import { planWeights } from './plan.js';
import { Reserves } from './reserves.js';
import { Sketch, SKETCH_WIDTH } from './sketch.js';
import { BODY } from '../player/tuning.js';
import { createBody, loopOf, makePart, movePart, shapeStroke, updateMass } from './stroke.js';
import { startOf } from './whiteout.js';

const DRAWING_TIME_SCALE = 0.04;
const MIN_STEP = 0.03; // metres the pen moves before the line grows
const MIN_LENGTH = 0.25; // anything shorter is a stray click, and costs nothing
const PAUSE = 0.12; // seconds the pen rests before ink gathers under it
const POUR_SPEED = 1.3; // square metres per real second while filling a shape
const PRESS_SPEED = 0.8; // times its own room that goes into a shape each real second at most, once it is full
// Newtons that something has to press on a balloon to burst it: when its lines are only just strained, and
// when they are as red as they get. In between it falls quickly. The player weighs 1200.
const BURSTS_AT = { calm: 9000, tight: 300 };
const RIPS = 3; // places where the outline of a balloon tears open
const RIP_WIDTH = 0.3; // metres
const BURST_SPEED = 2.5; // metres per second at which the shreds fly apart
const HOLD_TIME = 0.4; // seconds of holding still before a sketch is inked, longer than anyone pauses before drawing
const HOLD_REACH = 0.2; // moving further than this in that time starts a line instead

const MAX_STRETCH = 0.3; // metres between a line and what it touched before they no longer join

const MIDDLE_REACH = 1.2; // metres. A limp line can start from the middle of something this big, such as an apple
const HUB_REACH = { share: 0.35, least: 0.2, most: 0.45 }; // how near a wheel's centre a line starts or ends right on it, as a share of the radius and in metres
const AXLE_PLAY = 0.1; // metres that the ink around an axle may move when a drawing is cut
const PUZZLED = 0.3; // seconds that a pen is held still inside a shape before it tells about the bucket

const SKETCH_REACH = 0.28; // how near a sketch the pen must be held to ink it
const END_REACH = 0.3; // how near the end of a line to start for the line to continue
const SIDE_REACH = 0.1; // how near the edge of any other part of a drawing to start to join it
const MIN_DETAIL = 0.1; // like MIN_LENGTH, for lines that start on a drawing
const WEIGH_EVERY = 0.1; // real seconds between updates of what the sketches would weigh
const INKING_SPEED = 9; // metres per real second while a sketch turns into ink
const INKING_TIME = 1.2; // seconds at most, so long sketches go faster
const INKING_ALL_TIME = 0.7; // the same for every sketch at once, because the clock runs on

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
  /** Where drawings turn around each other: { frame, wheel, joint, anchor, wheelAnchor }. */
  axles = [];

  #physics;
  #view;
  #loop;
  #getPlayerCollider;
  #getMotor;
  #stepPlayerOver;
  #pens; // one for each brush, because a wider line fits through less
  #mouse; // which tool each mouse button holds
  #selected; // the tool in use, or else the one on the left button: a brush, an ink, 'pencil', 'eraser' or 'bucket'
  #button = 0; // the mouse button that was pressed last
  #rounds = new WeakMap(); // the wheels that sketched shapes would become
  #ink; // the ink on the pen that was held last, or that the pencil in hand sketches for
  #lead; // the pen that the pencil sketches for. Each sketch keeps the one it was drawn for
  #line = null; // the line being drawn
  #pressed = null; // a press on a sketch, which may still become a line
  #inking = null; // the sketches being turned into ink: { jobs, held, progress, seconds, all }
  #ids; // the tools this level has
  #tools; // what inks with `tool: true` do
  #using = null; // the tool that is on the page now
  #pouring = null; // the closed shape being filled
  #waiting = []; // finished lines that the player is standing in, in groups that turn solid together
  #sinceWeighed = 0; // real seconds
  #before = null; // the sketches as they were when the pencil was put down
  #undo = null; // the sketches as they were before the last change, or null
  #cursor = null;
  #hover = null;
  #latched = null; // what the end of the limp line in hand has caught on
  #ringAge = Infinity; // real seconds since then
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
   * @param holds the tools that the mouse buttons start with, as { left, right }, instead of what the player chose last
   * @param bar the toolbar that the tools are shown in (see Toolbar)
   */
  constructor({
    physics, view, loop, bar, ink, killY, brushes = Object.keys(BRUSHES), getPlayerCollider = () => null, stepPlayerOver = () => {}, onSelect = () => {},
    getMotor, getWeather, getMovers, solids, tools = {}, holds = null,
  }) {
    this.#physics = physics;
    this.#view = view;
    this.#loop = loop;
    this.#getPlayerCollider = getPlayerCollider;
    this.#getMotor = getMotor;
    this.#stepPlayerOver = stepPlayerOver;
    this.#pens = Object.fromEntries(Object.entries(BRUSHES).map(([id, { width }]) => [id, new Pen(physics, width)]));
    this.killY = killY;
    this.onSelect = onSelect;
    this.reserves = new Reserves(ink);
    this.bits = new Bits(view.scene);
    this.glue = new Glue({
      ink: { ...INKS.glue, id: 'glue' }, reserves: this.reserves, scene: view.scene, physics,
      getStrokes: () => this.strokes,
      getAxles: () => this.axles,
      onTear: ({ points, ink: { core, line } }) => points.forEach((p, i) => i % 3 || [core, line].forEach((color) => this.bits.spray(p, color, 4, 3))),
    });
    this.cords = new Cords({ physics, scene: view.scene, getStrokes: () => this.strokes, getMotor, getWeather, getMovers, solids, glue: this.glue });
    this.magnets = new Magnets({ physics, getStrokes: () => this.strokes, getMovers, solids });
    this.filings = new FilingsArt(view.scene);
    const first = Object.keys(ink).find((id) => !INKS[id].tool);
    this.#ink = dip(first, brushes.includes('pen') ? 'pen' : brushes[0]);
    this.#tools = Object.fromEntries(
      Object.keys(ink).filter((id) => INKS[id].tool).map((id) => [
        id, id === 'glue' ? this.glue : tools[id]({ ink: { ...INKS[id], id }, reserves: this.reserves, scene: view.scene, physics, drawing: this }),
      ]),
    );
    this.#tools.eraser = new Eraser({
      rubOut: (at, reach) => this.#rubOut(at, reach),
      isInk: (at) => Boolean(this.#anchorAt(at) ?? this.cords.tieAt(at, this.#ink)),
    });
    this.#ids = toolsOf(ink, brushes);
    this.#mouse = new MouseTools(this.#ids, holds ? { getItem: () => JSON.stringify(holds), setItem() {} } : undefined);
    const { left, right } = this.#mouse.held;
    this.#selected = left;
    const pen = [left, right].find(drawsLines);
    if (pen) this.#ink = penInk(pen);
    this.#lead = toolOf(this.#ink);
    this.hud = new InkHud({
      reserves: this.reserves, tools: this.#ids, bar, stage: view.stage,
      onPick: (id, button) => this.#pick(id, button),
      onLead: (id) => this.sketchFor(id),
      onInkAll: () => this.inkAll(),
    });
    this.joinRing = this.#makeJoinRing();
    this.liftLabel = makeLabel('ink-lift');
    this.stackLabel = makeLabel('ink-stack');
    this.#listen(view.canvas);
    this.#reportTool();
  }

  #reportTool() {
    const tool = this.#selected;
    const widths = { eraser: ERASER_WIDTH, bucket: 0 };
    this.onSelect({ tool, width: widths[tool] ?? (this.#tool ? INKS[tool].width : this.#ink.width), lead: tool === 'pencil' ? this.#lead : null });
  }

  /** Have the tool of a mouse button in hand. */
  #take(button) {
    const id = this.#mouse.held[button];
    if (id === this.#selected) return;
    this.#selected = id;
    this.#dip();
    this.#reportTool();
  }

  /** True if the tool in hand fills shapes, and can't draw lines. */
  get #fills() {
    return this.#selected === 'bucket' || Boolean(INKS[this.#selected]?.fillOnly);
  }

  /** What does the work of the tool in hand, if it is brushed onto the page. */
  get #tool() {
    return this.#tools[this.#selected] ?? null;
  }

  /** True while the mouse button is held to draw, fill or ink something. */
  get drawing() {
    return Boolean(this.#using || this.#line || this.#pouring || this.#pressed || this.#inking);
  }

  /**
   * What the player does on the page right now, as { tool, at }, or null. `at` is a place in the
   * world. Sketches that turn into ink have a `speed` in metres per second instead.
   */
  get atWork() {
    if (this.#inking) return { tool: this.#inking.jobs[0].line.ink.brush, at: null, speed: INKING_SPEED };
    if (this.#line) return { tool: this.#selected, at: this.#line.points.at(-1) };
    if (this.#using || this.#pouring) return { tool: this.#selected, at: this.#view.screenToWorld(this.#cursor.x, this.#cursor.y) };
    return null;
  }

  /** Put a tool on the 'left' or 'right' mouse button. */
  select(id, button = 'left') {
    if (this.drawing || !this.#ids.includes(id)) return;
    this.#mouse.pick(id, button);
    this.#take('left');
    if (drawsLines(id)) this.#setLead(id);
    if (!this.isPlanning) this.forgetUndo();
    this.hud.tellTool(id, button);
  }

  /** The player picked a tool for a button. Picking the pencil or eraser that is in hand puts it away. */
  #pick(id, button) {
    if (button === 'left' && id === this.#mouse.held.left && this.#mouse.isPlanning && !this.drawing) this.#stopPlanning();
    else this.select(id, button);
  }

  /** Get the ink of the pen in hand, or of the one that the pencil in hand sketches for. */
  #dip() {
    const id = this.#selected === 'pencil' ? this.#lead : this.#selected;
    if (drawsLines(id)) this.#ink = penInk(id);
  }

  /** The next sketches are for this pen. Those on the page stay as they are. */
  #setLead(id) {
    this.#lead = id;
    if (this.#selected !== 'pencil') return;
    this.#dip();
    this.#reportTool();
  }

  /** Take the pencil, if no button holds it, and sketch for this pen from now on. */
  sketchFor(id) {
    if (this.drawing || !this.#ids.includes(id) || !drawsLines(id)) return;
    if (!Object.values(this.#mouse.held).includes('pencil')) this.select('pencil');
    this.#setLead(id);
    this.hud.tellLead(id);
  }

  /** Sketch for the next pen of the level, if it has more than one. */
  #nextLead() {
    const pens = this.#ids.filter(drawsLines);
    if (pens.length > 1) this.sketchFor(pens[(pens.indexOf(this.#lead) + 1) % pens.length]);
  }

  /**
   * True in plan mode, while time stands still. That is as long as the left button holds a tool that
   * only works on sketches. On the right button, such a tool stops time only while it is used.
   */
  get isPlanning() {
    return this.enabled && (this.#mouse.isPlanning || isPlanner(this.#selected));
  }

  /** How fast time runs with what is in hand now. */
  get #pace() {
    if (this.isPlanning) return 0;
    return this.drawing && this.#using?.slow !== false ? DRAWING_TIME_SCALE : 1;
  }

  /** Go on with what the buttons held before plan mode. */
  #stopPlanning() {
    if (!this.#mouse.isPlanning) return;
    this.#mouse.stopPlanning();
    this.#take('left');
    this.forgetUndo();
  }

  /** True if there is something to undo. Only what was sketched or erased since plan mode began, or since ink was last used, can be. */
  get canUndo() {
    this.#noteStep();
    return Boolean(this.#undo) && !this.drawing;
  }

  /** Take back the last sketch, or the last one that was erased. Only the last, so it can't be done twice. */
  undo() {
    if (!this.canUndo) return;
    this.#restoreSketches(this.#undo);
    this.forgetUndo();
  }

  /** Nothing before this can be undone. */
  forgetUndo() {
    this.#before = this.#undo = null;
  }

  /** The tool in hand is about to be used. */
  #startStep() {
    this.#noteStep();
    if (!isPlanner(this.#selected)) {
      this.forgetUndo();
      return;
    }
    this.#before = this.#saveSketches();
  }

  /** Once the pencil is up, see whether it changed anything. */
  #noteStep() {
    if (!this.#before || this.drawing) return;
    const before = this.#before;
    this.#before = null;
    const isSame = ({ sketch, raw, ink }) => this.sketches.includes(sketch) && sketch.raw.length === raw.length && toolOf(sketch.ink) === toolOf(ink);
    if (before.length !== this.sketches.length || !before.every(isSame)) this.#undo = before;
  }

  #saveSketches() {
    return this.sketches.map((sketch) => ({ sketch, raw: sketch.raw, shape: sketch.shape, ink: sketch.ink }));
  }

  #restoreSketches(saved) {
    const now = this.sketches;
    for (const sketch of now) if (!saved.some((s) => s.sketch === sketch)) sketch.dispose();
    this.sketches = saved.map(({ sketch, raw, shape, ink }) => {
      if (!now.includes(sketch) || sketch.raw !== raw) sketch.restore(this.#view.scene, raw, shape);
      sketch.ink = ink;
      return sketch;
    });
  }

  /** Clear the page and refill every reserve. */
  reset() {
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
    for (const { art } of this.#waiting.flat()) art.dispose();
    this.#waiting = [];
    for (const stroke of [...this.strokes]) this.#remove(stroke);
    this.magnets.reset();
    for (const sketch of this.sketches) sketch.dispose();
    this.sketches = [];
    this.bits.clear();
    this.reserves.refill();
    this.forgetUndo();
    this.#stopPlanning();
    this.#loop.targetTimeScale = 1;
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
      emit('dissolve', stroke.body.translation());
      this.#remove(stroke);
      if (stroke === this.#pouring?.stroke) this.#finish();
    }
  }

  /** The same for limp lines. */
  dissolveCords(colliders) {
    for (const { chain, ink } of this.cords.dissolve(colliders)) for (const p of chain.nodes) this.bits.spray(p, ink.line, 1, 1.5);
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
    this.filings.dispose();
  }

  fixedUpdate(dt) {
    this.#waiting = this.#waiting.filter((lines) => !this.#tryToSolidify(lines));
    for (const stroke of [...this.strokes]) if (stroke.bend) this.#flex(stroke, dt);
    for (const stroke of this.strokes.filter(({ body }) => body.translation().y <= this.killY)) {
      this.#remove(stroke);
      if (stroke === this.#pouring?.stroke) this.#finish();
    }
    this.#burstTouched(dt);
    this.cords.update(dt, this.killY);
    this.magnets.update();
    for (const tool of Object.values(this.#tools)) tool.fixedUpdate?.(dt);
  }

  render(alpha, realDt) {
    if (!this.drawing) this.#take('left');
    if (this.#pressed && (this.#pressed.age += realDt) > HOLD_TIME) this.#beginHold();
    if (this.#line) this.#extend(this.#view.screenToWorld(this.#cursor.x, this.#cursor.y));
    if (this.#pouring) this.#pour(realDt);
    if (this.#inking) this.#inkMore(realDt);
    this.#using?.hold(realDt);
    for (const tool of Object.values(this.#tools)) tool.render?.(alpha, realDt);
    if (this.#line?.art) this.#rest(this.#line, realDt);
    if (this.#line?.changed) this.#redraw(this.#line);
    this.cords.render(alpha, realDt);
    this.filings.show([...this.magnets.spots, ...this.#wetSpots]);
    this.#showRing(realDt);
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
    this.#loop.targetTimeScale = this.#pace;
    this.hud.update({ held: this.#mouse.held, lead: this.#lead, planning: this.isPlanning, sketched: this.#sketched, drawing: this.drawing });
  }

  /** The poles of magnets that aren't part of the world yet. */
  get #wetSpots() {
    const lines = [this.#line, ...this.#waiting.flat()].filter((line) => line?.art && line.ink.poles);
    return lines.flatMap(({ points, shape = { points, closed: false } }) => spotsAlong(shape.points, shape.closed));
  }

  #listen(canvas) {
    const { signal } = this.#listeners;
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal });
    on(canvas, 'pointerdown', (e) => {
      if (!this.enabled) return;
      this.#hover = { x: e.clientX, y: e.clientY };
      const button = { 0: 'left', 2: 'right' }[e.button];
      if (!button || !e.isPrimary || this.drawing) return;
      canvas.setPointerCapture(e.pointerId);
      this.#button = e.button;
      this.#take(button);
      this.#cursor = { x: e.clientX, y: e.clientY };
      const at = this.#view.screenToWorld(e.clientX, e.clientY);
      this.#startStep();
      if (this.#fills) this.#beginPour(at);
      else if (this.#tool) this.#use(at);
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
      // Browsers send no pointerup for a button that is let go while the other one is still down.
      const mask = this.#button === 2 ? 2 : 1;
      if (e.button === this.#button && e.buttons && !(e.buttons & mask)) this.#finish();
    });
    on(canvas, 'pointerup', (e) => e.isPrimary && this.#finish());
    on(canvas, 'pointercancel', (e) => e.isPrimary && this.#finish());
    on(canvas, 'contextmenu', (e) => e.preventDefault());
    on(canvas, 'pointerleave', () => (this.#hover = null));
    on(window, 'blur', () => this.#finish());
    on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // those belong to the browser, or to undo
      // Shift changes what the key types, but not its code.
      const key = /^(?:Digit|Numpad|Key)(\w)$/.exec(e.code)?.[1];
      const id = key && this.#ids.find((tool) => keyOf(tool) === key);
      if (id && !e.repeat) this.#pick(id, e.shiftKey ? 'right' : 'left');
      if (e.code === 'KeyF' && !e.repeat) this.inkAll();
      if (e.code === 'KeyX' && !e.repeat) this.#nextLead();
    });
  }

  /** Put the tool in hand on the page. */
  #use(at) {
    if (!this.#tool.press(at)) {
      this.hud.refuse(this.#selected);
      return;
    }
    this.#using = this.#tool;
  }

  #begin(at) {
    const pencil = this.#selected === 'pencil';
    const ink = this.#ink;
    if (!pencil && this.reserves.left[ink.id] <= 0) return;
    if (!pencil && ink.limp) {
      this.#beginLimp(at);
      return;
    }
    const { old, anchor, tip, tie } = this.#startAt(at);
    const line = { ink, points: [], base: old?.path ?? [], start: anchor?.stroke, held: new Map(), changed: true, joins: false, tie };
    // The line it continues usually rests on something, so lift the pen clear of that first.
    const start = tie ? this.#startOnTie(ink, tie, at) : this.#pens[ink.brush].findStart(tip ?? at, this.#blocks);
    if (!start) return;
    this.#latch(tie);
    if (tip && tip !== start) line.points.push(tip);
    line.points.push(start);
    if (pencil) {
      line.sketch = old?.sketch ?? new Sketch({ scene: this.#view.scene, ink, isNamed: this.#ids.filter(drawsLines).length > 1 });
      this.sketches = this.sketches.filter((sketch) => sketch !== line.sketch);
    } else {
      line.art = this.#wetArt(ink);
      if (anchor) {
        this.#hold(line, anchor.stroke);
        this.#continue(line, anchor);
      }
    }
    this.#line = line;
  }

  /**
   * What a line that isn't limp would start from: `old` for a sketch that it continues, or `anchor`
   * for a drawing that it joins, or else the middle of a wheel. `tip` is the exact place. A sketch
   * of a limp line has a `tie` if it starts on something or snaps to it.
   */
  #startAt(at) {
    const old = this.#selected === 'pencil' ? this.#sketchEnd(at) : null;
    // A sketch for another pen isn't made longer, but the new one starts right at its end.
    if (old) return { old: toolOf(old.sketch.ink) === toolOf(this.#ink) ? old : null, tip: old.path.at(-1) };
    const tie = this.#selected === 'pencil' && this.#ink.limp ? this.cords.tieAt(at, { ...this.#ink, snap: true }) : null;
    if (tie) return { tie };
    const anchor = this.#anchorAt(at);
    const hub = this.#hubAt(at);
    // A line that already ends in the middle of the wheel comes first, but not the wheel's own rim.
    if (hub && (!anchor || (anchor.stroke === hub.stroke && dist(hub.at, at) < dist(anchor.at, at)))) return { hub, tip: hub.at };
    return { anchor, tip: anchor?.at };
  }

  /** The wheel whose middle is near a point, for the axle that is drawn from or to it. */
  #hubAt(at) {
    const wheels = this.strokes.filter(({ wheel }) => wheel).map((stroke) => ({ stroke, at: wheelCentre(stroke), radius: stroke.wheel.radius }));
    if (this.#selected === 'pencil') wheels.push(...this.sketches.map(({ shape }) => this.#roundOf(shape)).filter(Boolean));
    const reach = ({ radius }) => Math.min(HUB_REACH.most, Math.max(HUB_REACH.least, radius * HUB_REACH.share));
    const near = wheels.filter((hub) => dist(hub.at, at) < reach(hub));
    return near.length ? near.reduce((a, b) => (dist(b.at, at) < dist(a.at, at) ? b : a)) : null;
  }

  /** The wheel that a sketched shape would become, or null. */
  #roundOf(shape) {
    if (!this.#rounds.has(shape)) {
      const radius = shape.closed ? wheelRadius(shape.points) : 0;
      this.#rounds.set(shape, radius ? { at: lineMass(shape.points, SKETCH_WIDTH, true).centre, radius } : null);
    }
    return this.#rounds.get(shape);
  }

  /** The wheel in whose middle a line is about to end, if it comes from outside of it. */
  #endHub(line) {
    if (line.ink.limp && line.art) return null;
    const hub = this.#hubAt(line.points.at(-1));
    return hub && dist(this.#path(line)[0], hub.at) > hub.radius ? hub : null;
  }

  /** Let a line that ends near the middle of a wheel end exactly there, if there is ink for that. */
  #endOnHub() {
    const line = this.#line;
    const hub = line && !line.joins && this.#endHub(line);
    if (!hub) return;
    const gap = dist(line.points.at(-1), hub.at);
    if (line.sketch || this.reserves.metresLeft(line.ink) > gap + 0.01) this.#extend(hub.at);
  }

  /** Start a limp line, tied to whatever is under the pen. It isn't solid, so it joins nothing. */
  #beginLimp(at) {
    const ink = this.#ink;
    const tie = this.cords.tieAt(at, { ...ink, snap: true });
    const start = this.#startOnTie(ink, tie, at);
    if (!start) return;
    this.#latch(tie);
    const art = this.#wetArt(ink);
    this.#line = { ink, art, points: [start], base: [], held: new Map(), changed: true, joins: false, tie };
  }

  #startOnTie(ink, tie, at) {
    return this.#pens[ink.brush].findStart(tie && !tie.snapped ? this.cords.placeOf(tie) : at, this.#blocks, tie?.body ? MIDDLE_REACH : undefined);
  }

  /** Make a click when the end of a limp line catches on something, or null when it is on nothing any more. */
  #latch(tie) {
    const on = tie && (tie.stroke ?? tie.body ?? tie.rope ?? tie.glue?.[0] ?? 'ground');
    if (on && on !== this.#latched) {
      this.#ringAge = 0;
      emit('sound', { name: 'latch', ...this.cords.placeOf(tie) });
    }
    this.#latched = on;
  }

  /** What the end of a limp line would be tied to if it were let go here. */
  #endTie(line) {
    const from = line.tie ? this.cords.placeOf(line.tie) : this.#path(line)[0];
    return this.cords.tieAt(line.points.at(-1), { width: line.ink.width, from, start: line.tie, snap: true });
  }

  /** Move the ends of a limp line over to what they snap to, for as much ink as that takes. */
  #snapEnds(line) {
    const points = this.cords.snapped(line.points, [line.tie, this.#endTie(line)]);
    if (points === line.points) return;
    const more = pathLength(points) - pathLength(line.points);
    const afford = line.sketch ? Infinity : this.reserves.metresLeft(line.ink);
    line.points = more > afford ? startOf(points, pathLength(line.points) + afford) : points;
    if (line.sketch) return;
    if (more < 0) this.reserves.refund(line.ink, -more);
    else this.reserves.spend(line.ink, Math.min(more, afford));
  }

  /** Let go of a limp line, tied to what is at its ends now. */
  #hang(line) {
    const { points, ink, art } = line;
    const from = line.tie ? this.cords.placeOf(line.tie) : points[0];
    const ties = [line.tie ?? this.cords.tieAt(points[0], ink), this.cords.tieAt(points.at(-1), { width: ink.width, from, start: line.tie })];
    this.cords.add({ points, ink, art, ties });
  }

  /** Tie a new part of a drawing to the limp lines that it was drawn over. */
  #hangOn(stroke, part) {
    const knots = this.cords.hangOn(stroke, part, this.#cordArt);
    for (const at of knots) emit('sound', { name: 'latch', ...at });
  }

  #cordArt = (ink) => {
    const art = new StrokeArt(ink);
    this.#view.scene.add(art.group);
    return art;
  };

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
          best = { stroke, part, at: path.at(-1), path, backward: path !== points };
        }
      }
    }
    return best;
  }

  /** Going on from the end of a single line of the same ink makes it longer, and it can become a loop. */
  #continue(line, { stroke, part, path, backward }) {
    if (!path || stroke.parts.length > 1 || part.ink.id !== line.ink.id || part.ink.brush !== line.ink.brush) return;
    line.base = path;
    line.continues = stroke;
    line.backward = backward;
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
    else if (line.ink.limp) {
      // It is shown the way it will be tied, and its colour tells what it is going to be.
      const ties = [line.tie, this.#endTie(line)];
      const points = this.cords.snapped(line.points, ties);
      line.art.setShape({ points, closed: false });
      line.art.tint(this.cords.coreOf(points, ties));
    } else line.art.setShape({ points: line.points, closed: false, pole: poleOf(line) });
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

  /** Circles the start of a line that would close if let go, or the spot a new line would join. A cross in it marks the middle of a wheel, or what a limp line gets tied to. */
  #showRing(realDt) {
    this.#ringAge += realDt;
    let at = null;
    let hub = null;
    const draws = !this.#fills && !this.#tool;
    let tie = null;
    const limp = draws && this.#ink.limp;
    const pencil = this.#selected === 'pencil';
    if (this.#line?.joins) [at] = this.#path(this.#line);
    else if (this.#line) {
      if (limp && pathLength(this.#line.points) > MIN_LENGTH) tie = this.#endTie(this.#line);
      if (limp) this.#latch(tie);
      if (!tie && (pencil || !limp)) hub = this.#endHub(this.#line);
      if (!limp && !hub) at = this.#ropeEndAt(this.#line.points.at(-1));
      at = hub?.at ?? at;
    }
    else if (!this.drawing && this.enabled && this.#hover && draws) {
      const cursor = this.#view.screenToWorld(this.#hover.x, this.#hover.y);
      if (limp && !pencil) tie = this.cords.tieAt(cursor, { ...this.#ink, snap: true });
      else ({ hub, tip: at, tie } = this.#startAt(cursor));
      if (!limp) at ??= this.#ropeEndAt(cursor);
    }
    if (tie) at = this.cords.placeOf(tie);
    this.joinRing.visible = Boolean(at);
    this.joinRing.userData.cross.visible = Boolean(hub || tie);
    this.joinRing.scale.setScalar(1 + 0.7 * Math.exp(-this.#ringAge * 14)); // it jumps when a line catches on something
    if (at) this.joinRing.position.set(at.x, at.y, 3);
  }

  /** The loose end of a limp line near a point, which a solid line drawn from here would hang from. */
  #ropeEndAt(at) {
    const tie = this.cords.endAt(at);
    return tie && this.cords.placeOf(tie);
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
    const tags = [];
    for (const sketch of this.sketches) {
      // While it is being inked, its ink has already been taken out of the reserve.
      const paid = this.#inking?.jobs.some((job) => job.sketch === sketch) ? Infinity : 0;
      sketch.updateLabel(this.#view, this.reserves.left[sketch.ink.id] + paid, tags);
    }
    const { sketch, points, ink } = this.#line ?? {};
    if (sketch?.raw) sketch.updateLabel(this.#view, this.reserves.left[ink.id], tags, points.at(-1));
  }

  /**
   * While helium goes in, tell how much more the drawing could carry, or how much too heavy it is.
   * While glue is brushed on, tell how much it will hold.
   */
  #showLift() {
    const { promise } = this.glue;
    if (promise) {
      this.liftLabel.hidden = false;
      this.liftLabel.textContent = `holds ${promise.kg} kg${promise.isFull ? ', full' : ''}`;
      this.#placeLiftLabel(true);
      return;
    }
    const { stroke, ink } = this.#pouring ?? {};
    this.liftLabel.hidden = !ink?.lift;
    if (!ink?.lift) return;
    const lift = stroke.parts.reduce((sum, { fill }) => sum + (fill?.lift?.kg ?? 0), 0);
    const rider = this.#getMotor?.()?.body.translation();
    const isRidden = Boolean(rider) && stroke.parts.some((part) => part.cage && isAround(stroke, part, rider));
    const spare = Math.round(lift - weightOf(stroke) - (isRidden ? BODY.mass : 0));
    if (isRidden) this.liftLabel.textContent = spare > 0 ? `lifts you and ${spare} kg` : `${-spare} kg too heavy with you`;
    else this.liftLabel.textContent = spare > 0 ? `lifts ${spare} kg` : `${-spare} kg too heavy`;
    const strain = Math.max(...stroke.parts.map(({ fill }) => fill?.strain ?? 0));
    const isStrained = strain > 0.05;
    if (isStrained) this.liftLabel.textContent += strain > 0.6 ? ', about to burst!' : ', stretched';
    this.#placeLiftLabel(spare > 0, isStrained);
  }

  #placeLiftLabel(rises, isStrained = false) {
    this.liftLabel.classList.toggle('rises', rises);
    this.liftLabel.classList.toggle('strained', isStrained);
    const { x, y } = this.#cursor;
    this.liftLabel.style.transform = `translate(${x}px, ${y}px) translate(-50%, 28px)`;
  }

  /** Handle a press of the pen on a sketch. False if there is none. */
  #press(at) {
    if (this.#selected === 'pencil') return false;
    const sketch = this.#nearestSketch(at, SKETCH_REACH);
    if (!sketch) return false;
    this.#pressed = { sketch, at, age: 0 };
    return true;
  }

  /** Start filling the closed shape around a point. */
  #beginPour(at) {
    this.#pouring = this.#fillableAt(at, this.#selected);
    if (!this.#pouring) this.hud.refuse(this.#selected);
  }

  /** The closed shape around a point that has room for what a tool fills it with, and the point as that shape sees it. */
  #fillableAt(at, tool) {
    for (const stroke of this.strokes) {
      for (const part of stroke.parts) {
        // The bucket holds the ink of the ordinary pens, whatever the shape was drawn with.
        const ink = dip(tool === 'bucket' ? 'black' : tool, part.ink.brush);
        if (!part.fill?.takes(ink) || !(this.reserves.left[ink.id] > 0)) continue;
        const local = seenFrom(stroke, part, at);
        if (containsPoint(part.points, local)) return { stroke, part, ink, local };
      }
    }
    return null;
  }

  /** The helium at a point that something can be at: { share, body }, with how thick it is up to 1, or null in plain air. */
  gasAt(at) {
    let gas = null;
    for (const stroke of this.strokes) {
      for (const part of stroke.parts) {
        const { cage, fill } = part;
        if (cage && fill?.ink?.lift && fill.share > (gas?.share ?? 0) && isAround(stroke, part, at)) gas = { share: Math.min(1, fill.share), body: stroke.body };
      }
    }
    return gas;
  }

  /** Dragging out of a press draws a line. */
  #dragFromPress(to) {
    const { at } = this.#pressed;
    if (dist(at, to) < HOLD_REACH) return;
    this.#pressed = null;
    this.#begin(at);
  }

  #beginHold() {
    const { sketch } = this.#pressed;
    this.#pressed = null;
    this.#beginInking([sketch]);
  }

  /** What inking every finished sketch would cost, and whether there is enough ink. */
  get #sketched() {
    if (!this.sketches.length || this.#inking) return null;
    const cost = this.sketches.reduce((sum, sketch) => sum + sketch.cost, 0);
    return { cost, enough: this.reserves.covers(this.sketches) };
  }

  /**
   * Turn every sketch into ink at once. They all turn solid at the same moment, or none do. In plan
   * mode that is when time goes on. If they can't be inked, plan mode stays.
   */
  inkAll() {
    if (!this.enabled || this.drawing || !this.sketches.length) return;
    if (!this.#sketched.enough) {
      this.hud.refuseInkAll();
      return;
    }
    this.#beginInking(this.sketches, { all: true });
  }

  /** Start turning sketches into ink, if there is enough ink and nothing is in the way. */
  #beginInking(sketches, { all = false } = {}) {
    const isClear = ({ raw, ink }) => raw.every((p) => this.#pens[ink.brush].fits(p, this.#blocks));
    const refused = this.reserves.covers(sketches) ? sketches.filter((s) => !isClear(s)) : sketches;
    if (refused.length) {
      for (const sketch of refused) sketch.refuse();
      return;
    }
    const held = new Map();
    const jobs = sketches.map((sketch) => ({ sketch, line: this.#lineFrom(sketch, held) }));
    const longest = Math.max(...sketches.map(({ length }) => length));
    this.#inking = { jobs, held, all, progress: 0, seconds: Math.min(all ? INKING_ALL_TIME : INKING_TIME, longest / INKING_SPEED) };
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
    const { jobs, progress, seconds, all } = this.#inking;
    const next = Math.min(1, progress + realDt / seconds);
    this.#inking.progress = next;
    for (const { sketch } of jobs) {
      this.reserves.spend(sketch.ink, (next - progress) * sketch.length);
      sketch.showInked(next * sketch.length);
    }
    if (next < 1) return;

    this.#inking = null;
    // Pay for the lines one after another, so that each is recorded with its own cost.
    for (const { sketch } of jobs) this.reserves.refund(sketch.ink, sketch.length);
    const lines = jobs.flatMap(({ sketch, line }) => {
      this.#removeSketch(sketch);
      line.art = this.#wetArt(line.ink);
      if (!line.ink.limp) return this.#present(line);
      this.reserves.spend(sketch.ink, sketch.length);
      emit('line', line);
      line.art.setShape({ points: line.points, closed: false });
      return [line];
    });
    this.#solidifySoon(lines);
    // In plan mode, time waits until all of it is on the page.
    if (all) this.#stopPlanning();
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

  #pour(realDt) {
    const { stroke, part, ink } = this.#pouring;
    const { fill, art } = part;
    // Pressing more gas into a small shape goes slowly enough to stop in time.
    const speed = fill.share < 1 ? POUR_SPEED : Math.min(POUR_SPEED, fill.area * PRESS_SPEED);
    const area = speed * realDt;
    const poured = Math.min(area, fill.roomFor(ink), this.reserves.areaLeft(ink));
    fill.pour(poured, ink);
    this.reserves.spendOnFill(ink, poured);
    updateMass(stroke);
    art.showFill(fill);
    const { strain } = fill;
    if (strain >= 1) this.#burst(stroke, part);
    else if (poured < area) this.#finish();
    else if (strain > 0) emit('sound', { name: 'stretch', gain: 0.5 + strain / 2, rate: 0.8 + strain * 0.7 });
  }

  /** Burst every overfilled balloon that something pushes on too hard. The redder its lines, the less that takes. */
  #burstTouched(dt) {
    for (const stroke of [...this.strokes]) {
      for (const part of stroke.parts) {
        const strain = part.fill?.strain ?? 0;
        if (!strain) continue;
        let [sum, most, place] = [0, 0, null];
        for (const collider of stroke.colliders.get(part).flat()) {
          readContacts(this.#physics.world, collider, dt, (at, fx, fy) => {
            const force = Math.hypot(fx, fy);
            sum += force;
            if (force > most) [most, place] = [force, { x: at.x, y: at.y }];
          });
        }
        if (sum <= BURSTS_AT.calm * (BURSTS_AT.tight / BURSTS_AT.calm) ** strain) continue;
        this.#burst(stroke, part, place);
        break; // what is left of the drawing is a new one
      }
    }
  }

  /** The outline of a balloon tears open, at a place in the world and across from it, and its shreds fly off. */
  #burst(stroke, part, place = null) {
    if (part === this.#pouring?.part) this.#finish();
    const points = worldPoints(stroke, part);
    const first = place ? nearestOn({ points, closed: true }, place).i : Math.floor(Math.random() * points.length);
    const rips = Array.from({ length: RIPS }, (_, k) => points[(first + Math.round((k * points.length) / RIPS)) % points.length]);
    const { centre } = lineMass(points, part.ink.width, true);
    const { line: color } = part.ink;
    for (let i = 0; i < points.length; i += 3) this.bits.spray(points[i], part.fill.ink.line, 1, 5);
    for (const rip of rips) this.bits.spray(rip, color, 4, 5);
    const pieces = this.#cut(stroke, brushOf(rips.map((rip) => [rip]), RIP_WIDTH), [stroke], part);
    for (const { body, parts } of pieces) {
      if (parts.some((one) => stroke.parts.includes(one))) continue; // what the balloon carried just falls
      const c = body.worldCom();
      const far = dist(c, centre) || 1;
      const v = body.linvel();
      body.setLinvel({ x: v.x + ((c.x - centre.x) / far) * BURST_SPEED, y: v.y + ((c.y - centre.y) / far) * BURST_SPEED }, true);
    }
    this.#physics.world.forEachRigidBody((body) => body.isDynamic() && body.wakeUp());
    emit('pop', { x: rips[0].x, y: rips[0].y, color });
  }

  #finish() {
    // Only inking a single sketch needs the button to be held.
    if (this.#inking?.all) return;
    if (this.#using) {
      const tool = this.#using;
      this.#using = null;
      tool.release();
      return;
    }
    if (this.#pouring || this.#pressed || this.#inking) {
      if (this.#inking) this.#stopInking();
      if (this.#pouring) emit('pour', { part: this.#pouring.part, ink: this.#pouring.ink, at: this.#pouring.local });
      this.#pouring = null;
      this.#pressed = null;
    }
    this.#endOnHub();
    const line = this.#line;
    if (!line) return;
    this.#line = null;
    this.#latched = null;
    const length = pathLength(line.points);
    if (line.sketch) {
      // Too short to be meant: put back the sketch it continued, if any.
      if (line.ink.limp && length >= MIN_LENGTH) this.#snapEnds(line);
      const path = length < MIN_LENGTH ? line.base : this.#path(line);
      if (path.length) {
        line.sketch.set(path, shapeStroke(path));
        this.sketches.push(line.sketch);
      } else {
        line.sketch.dispose();
        // A click on a sketch makes it one for the pen that the pencil sketches for now.
        const clicked = this.#nearestSketch(line.points[0], SKETCH_REACH);
        if (clicked) clicked.ink = line.ink;
      }
      return;
    }
    if (length < (line.start ? MIN_DETAIL : MIN_LENGTH)) {
      // Holding a pen inside a shape is how others fill it, so tell what does that here.
      if (line.resting > PUZZLED && this.#fillableAt(line.points[0], 'bucket')) this.hud.suggestBucket();
      this.reserves.refund(line.ink, length);
      line.art.dispose();
      this.#dropHeld(line);
      return;
    }
    if (line.ink.limp) {
      this.#snapEnds(line);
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
      line.backward = false;
    }
    const [first, ...others] = loopOf(this.#path(line)) ? [line.points] : unfold(line.points, line.ink.width);
    line.points = first;
    const { ink, held } = line;
    const lines = [line, ...others.map((points) => ({ ink, held, points, base: [], art: this.#wetArt(ink) }))];
    if (ink.poles) this.#alignPoles(lines);
    for (const one of lines) {
      this.reserves.spend(ink, pathLength(one.points));
      emit('line', one);
      one.shape = shapeStroke(this.#path(one));
      // A magnet that was made longer at its start keeps its colours the way they were.
      if (one.backward) one.shape.points.reverse();
      // Until it is solid, a continued line shows only its new part. The old part is still there.
      one.art.setShape(one.continues ? { points: one.points, closed: false, pole: poleOf(one) } : one.shape);
    }
    return lines;
  }

  /** A magnet drawn over another one, in whichever direction, makes that stronger: red goes on red. */
  #alignPoles(lines) {
    const below = this.strokes.flatMap((stroke) => stroke.parts.filter(({ ink, closed }) => ink.poles && !closed).map((part) => inWorld(stroke, part)));
    for (const line of lines) {
      const { points, ink, continues } = line;
      const under = !continues && below.find((part) => runsAlong(points, ink, part));
      if (under && nearestOn(under, points[0]).i > nearestOn(under, points.at(-1)).i) line.points = [...points].reverse();
      below.unshift({ points: line.points, closed: false, ink });
    }
  }

  #solidifySoon(lines) {
    if (!this.#tryToSolidify(lines)) this.#waiting.push(lines);
  }

  /**
   * Make finished lines part of the world, all at once, unless the player is in the way. They
   * step up onto a line that only crosses their feet. Any others hang in the air until they move.
   * Limp lines are never in the way, but wait for the others, which they may be tied to.
   */
  #tryToSolidify(lines) {
    const solid = lines.filter(({ ink }) => !ink.limp);
    const blocking = solid.filter((line) => this.#touchesPlayer(line));
    // The player's collider follows at the next physics step, so try again after that.
    for (const { shape, ink } of blocking) this.#stepPlayerOver(shape.points, ink.width / 2);
    if (blocking.length) return false;
    // Wheels come first, so that a line through them can be their axle.
    for (const line of [...solid].sort(byShape)) this.#solidify(line, solid);
    const limp = lines.filter(({ ink }) => ink.limp);
    for (const line of limp) this.#hang(line);
    // They weren't there yet when the shapes over them turned solid.
    if (limp.length) {
      for (const stroke of [...this.strokes]) for (const part of stroke.parts) if (solid.some(({ art }) => art === part.art)) this.#hangOn(stroke, part);
    }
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
    this.#hangOn(stroke, part);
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
    const { body, bend, colliders } = createBody(this.#physics, parts, welds);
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
    const stroke = { body, bend, colliders, parts, welds, group, wheel: findWheel(parts) };
    this.strokes.push(stroke);
    if (parts.includes(this.#pouring?.part)) this.#pouring.stroke = stroke;
    return stroke;
  }

  #attach(frame, wheel, at, wheelAt) {
    const axle = pin(this.#physics, frame, wheel, at, wheelAt);
    this.axles.push(axle);
    const { bend } = frame;
    const gap = (part) => nearestOn({ ...part, points: bend?.pointsOf(part) ?? part.points }, axle.anchor).d;
    const part = frame.parts.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    // The art of a closed part moves as a whole, and that of a line gets new points.
    part.art.addHub(part.closed && bend ? moveBack(bend.poseOf(part), axle.anchor) : axle.anchor);
    frame.group.position.z = 2.1; // in front of its wheels
  }

  /** Bend a drawing under the load it carries, and snap it if that is too much. */
  #flex(stroke, dt) {
    const { changed, snapped } = stroke.bend.update(dt);
    stroke.flexing = changed;
    stroke.wasFlexing ||= changed;
    if (changed) for (const axle of this.axles) if (axle.frame === stroke || axle.wheel === stroke) movePin(axle);
    if (snapped) this.#snap(stroke, snapped);
  }

  #snap(stroke, hinge) {
    const { body, bend, parts, welds } = stroke;
    const motion = motionOf(stroke);
    const at = toWorld(body, moveBy(bend.poseOf(hinge.part, 1, hinge.point), hinge.at));
    const { line: color } = hinge.part.ink;
    const axles = this.#axlesOf([stroke]);
    this.#takeApart(stroke);
    this.bits.spray(at, color, 9, 5);
    emit('snap', { ...at, color });

    const pieces = this.#replace(stroke, split(parts, welds, bend.sidesOf(hinge)), motion);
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

  /** Put the drawings in the world that are left of one that was taken apart. They move on like it did. */
  #replace(stroke, groups, motion) {
    const pieces = groups.map((group) => this.#build(group));
    for (const { art } of stroke.parts) if (!groups.some((g) => g.parts.some((part) => part.art === art))) art.dispose();
    for (const piece of pieces) {
      setMotion(piece, [motion]);
      if (stroke.glue) this.glue.stick(piece, [...stroke.glue]);
    }
    return pieces;
  }

  /** Square metres of ink that correction fluid would erase on its way along these points. */
  sizeUnder(points, width) {
    const brush = brushOf([points], width);
    return this.strokes.reduce((sum, stroke) => sum + sizeUnder(stroke, brush), 0) + this.cords.sizeUnder(brush);
  }

  /** Erase drawings and ropes where a brush of this width goes along these points. What is left falls apart. */
  erase(points, width) {
    this.eraseAlong([points], width);
  }

  /** The same along several paths at once. */
  eraseAlong(paths, width) {
    const brush = brushOf(paths, width);
    const cut = this.strokes.filter((stroke) => sizeUnder(stroke, brush));
    this.cords.cut(brush, this.#cordArt);
    for (const stroke of cut) this.#cut(stroke, brush, cut);
    if (cut.length) this.#physics.world.forEachRigidBody((body) => body.isDynamic() && body.wakeUp());
  }

  /** Erase what a brush covers of a drawing, or `only` of one part. `queue` lists the drawings that are being cut. Returns what is left. */
  #cut(stroke, brush, queue, only = null) {
    const motion = motionOf(stroke);
    // An axle holds on as long as the ink around it is still there.
    const axles = this.#axlesOf([stroke]).map((axle) => {
      const p = axle.frame === stroke ? axle.at : axle.wheelAt;
      return { ...axle, p, gap: gapTo(stroke, p) };
    });
    const gas = stroke.parts.filter(({ fill }) => fill?.ink?.lift);
    this.#takeApart(stroke);
    const { parts, welds } = stroke;
    const groups = cutDrawing(parts, welds, brush, only);
    for (const { points, fill, ink } of gas) {
      if (groups.some((group) => group.parts.some((part) => part.fill === fill))) continue;
      for (const p of points) if (gapToBrush(brush, p) < (brush.width + ink.width) / 2) this.bits.spray(p, fill.ink.line, 3, 3);
    }
    const pieces = this.#replace(stroke, groups, motion);
    const bare = new Set(); // the frames of wheels that came off
    for (const { frame, wheel, at, wheelAt, p, gap } of axles) {
      const piece = pieces.find((one) => gapTo(one, p) < gap + AXLE_PLAY);
      if (piece) this.#attach(frame === stroke ? piece : frame, wheel === stroke ? piece : wheel, at, wheelAt);
      else if (wheel === stroke) bare.add(frame);
    }
    for (const frame of bare) this.#rebuild(frame, queue);
    return pieces;
  }

  /** Put a drawing together again, without the axles that it lost. */
  #rebuild(stroke, queue) {
    const motion = motionOf(stroke);
    const axles = this.#axlesOf([stroke]);
    this.#takeApart(stroke);
    const [rebuilt] = this.#replace(stroke, [stroke], motion);
    for (const { frame, wheel, at, wheelAt } of axles) {
      this.#attach(frame === stroke ? rebuilt : frame, wheel === stroke ? rebuilt : wheel, at, wheelAt);
    }
    const i = queue.indexOf(stroke);
    if (i >= 0) queue[i] = rebuilt;
  }

  /** Rub out the sketch nearest to a point. False if there is none within reach. */
  #rubOut(at, reach) {
    const sketch = this.#nearestSketch(at, reach);
    if (!sketch) return false;
    const { points } = sketch.shape;
    for (let i = 0; i < points.length; i += 4) this.bits.spray(points[i], PENCIL.line, 1, 1.5);
    this.#removeSketch(sketch);
    return true;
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
    for (const axle of this.axles) if (axle.wheel === stroke) axle.frame.bend?.release(axle.anchor);
    this.axles = this.axles.filter(({ frame, wheel }) => frame !== stroke && wheel !== stroke);
  }

  #makeJoinRing() {
    const circle = Array.from({ length: 28 }, (_, i) => {
      const t = (i / 28) * Math.PI * 2;
      return { x: Math.cos(t) * 0.26, y: Math.sin(t) * 0.26 };
    });
    const ring = new THREE.Mesh(lineGeometry(circle, 0.05, { closed: true }), lineMaterial(0x4fae4a, { vivid: true }));
    ring.visible = false;
    const cross = new THREE.Group();
    for (const [x, y] of [[0.13, 0], [0, 0.13]]) cross.add(new THREE.Mesh(lineGeometry([{ x: -x, y: -y }, { x, y }], 0.05), ring.material));
    ring.add(cross);
    ring.userData.cross = cross;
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

/** The colour of the bit that is being added to a magnet, 0 or 1, or undefined for a whole one, which has both. */
const poleOf = ({ continues, backward }) => (continues ? Number(!backward) : undefined);

const motionOf = ({ body }) => ({ velocity: body.linvel(), spin: body.angvel(), origin: body.translation(), mass: 1 });

const sizeUnder = (stroke, brush) => erasedFromParts(stroke.parts.map((part) => inWorld(stroke, part)), brush);

/** How far a place in the world is from the ink of a drawing, or from the inside of its closed shapes. */
function gapTo(stroke, p) {
  return Math.min(...stroke.parts.map((part) => {
    const points = worldPoints(stroke, part);
    return part.closed && containsPoint(points, p) ? 0 : nearestOn({ points, closed: part.closed }, p).d;
  }));
}

/** Where the points of a part are in the world, as it is bent now. */
function worldPoints({ body, bend }, part) {
  return (bend?.pointsOf(part) ?? part.points).map((p) => toWorld(body, p));
}

/** A place in the world as a part sees it, whose points are where they were before it bent. */
function seenFrom({ body, bend }, part, at) {
  const onBody = toLocal(body, at);
  return bend ? moveBack(bend.poseOf(part), onBody) : onBody;
}

const isAround = (stroke, part, at) => containsPoint(part.points, seenFrom(stroke, part, at));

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
  for (const { points, closed, cage, ink, rims } of parts) {
    const radius = closed && !cage && !rims ? wheelRadius(points) : 0;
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
