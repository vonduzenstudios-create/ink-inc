import * as THREE from 'three';
import './maker.css';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { emit, on } from '../core/events.js';
import { GLYPHS } from './icons.js';
import { add, areaFrom, boxArea, boxPoints, cornersOf, cut, MOST_CORNERS, refit, STEP, straighten } from './land.js';
import { Overlay } from './overlay.js';
import { checkPage, copyOf, isBetter, LARGEST, levelOf, NAME_LENGTH, SMALLEST, STARTERS, wholeLand, worriesOf } from './page.js';
import { openPages, openShare, openSupplies } from './sheets.js';
import { boxOf, hasRoom, make, placed, settled, stretched, THINGS, turned } from './things.js';
import { tipOf, Tray } from './tray.js';

const REACH = 16; // pixels around a handle that still take hold of it
const CLICK = 5; // pixels that the mouse may move in a click
const KEPT = 100; // steps that can be undone
const PAN = 14; // metres per second with the arrow keys
const BUSY = 2.5; // the page is built again at most every so many times as long as that takes
const SAVE_AFTER = 0.4; // seconds
const TALK = 4; // seconds that a message stays

const LAND_TOOLS = new Set(['draw', 'box', 'cut']);
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] };

/**
 * The level maker. The page that is being made is always a real level that stands still, built again
 * whenever something changes, so it looks exactly as it will when it is played.
 */
export class Maker {
  #page; // as it is saved
  #shown; // what is on the screen, with whatever the mouse holds
  #built = null; // what the level was built from
  #undone = [];
  #done = [];
  #tool = 'hand';
  #kind = 'grass';
  #picked = -1; // which of the page's things has a frame around it
  #hovered = -1;
  #drag = null; // what the mouse does while its button is held
  #edge = null; // the edge of the page under the mouse
  #pointed = null; // the tool in the tray under the mouse
  #mouse = null; // window pixels
  #held = new Set(); // arrow keys
  #cost = 0; // seconds that it took to build the page last time
  #wait = 0;
  #unsaved = 0;
  #message = null; // { text, until, isBad }
  #worries = [];
  #place = null; // where the view was before the page was played

  /**
   * @param page the page to go on with, or null to start with picking one
   * @param isCopy whether it came with a link, and isn't on the shelf yet
   * @param problem something to tell the player first, or null
   */
  constructor({ game, shelf, page, isCopy = false, problem = null }) {
    this.game = game;
    this.view = game.view;
    this.shelf = shelf;
    document.body.classList.add('own-page');
    document.title = 'Level maker · Show Your Work';
    this.overlay = new Overlay(game.view);
    this.tray = new Tray({
      onPick: (tool) => this.pick(tool),
      onKind: (kind) => {
        this.#kind = kind;
        if (!LAND_TOOLS.has(this.#tool) || this.#tool === 'cut') this.pick('draw');
        else this.#showTray();
      },
      onPoint: (tool) => (this.#pointed = tool),
    });
    this.#makeBar();
    this.#makeButtons();
    keepWarm(game.view);
    this.view.stage.append(this.overlay.canvas, this.menu);
    document.body.append(this.tray.root);
    this.#listen();
    this.open(page ?? copyOf(STARTERS[0]), { isNew: !page || isCopy });
    if (problem) this.#say(problem, { isBad: true, seconds: 10 });
    if (!page) this.#openPages(true);
  }

  get isPlaying() {
    return this.game.maker === null;
  }

  // --- Pages ---

  /** Go on with a page. A new one is only kept once something on it was changed. */
  open(page, { isNew = false } = {}) {
    this.#save();
    this.#page = this.#shown = copyOf(page);
    this.#done = [];
    this.#undone = [];
    this.#picked = this.#hovered = -1;
    this.#built = null;
    if (!isNew) this.shelf.keep(this.#page);
    this.name.value = page.name;
    this.#edit();
    this.#showAll();
  }

  /** Take a changed page, as one step that can be undone. */
  #commit(next, { sameRun = false } = {}) {
    if (JSON.stringify(next) === JSON.stringify(this.#page)) {
      this.#shown = this.#page;
      return true;
    }
    try {
      checkPage(next);
    } catch (error) {
      console.warn(error);
      this.#shown = this.#page;
      emit('sound', { name: 'refuse' });
      this.#say('That is more than fits on one page.', { isBad: true });
      return false;
    }
    this.#done.push(this.#page);
    if (this.#done.length > KEPT) this.#done.shift();
    this.#undone = [];
    // The old best run may not even be possible any more.
    this.#take(sameRun ? next : { ...next, run: null });
    return true;
  }

  #take(page) {
    this.#page = this.#shown = page;
    this.#unsaved = SAVE_AFTER;
    if (this.#picked >= page.things.length) this.#picked = -1;
    this.#worries = worriesOf(page);
    this.#showTray();
  }

  #step(from, to) {
    if (!from.length || this.#drag) return;
    to.push(this.#page);
    const page = from.pop();
    // The name isn't part of what can be undone.
    this.#take({ ...page, id: this.#page.id, name: this.#page.name });
    emit('sound', { name: 'undo' });
  }

  #save() {
    if (!this.#unsaved) return;
    this.#unsaved = 0;
    this.shelf.keep(this.#page);
    if (!this.shelf.isKept) this.#say('Your browser would not save this page. Share it, and keep the link.', { isBad: true, seconds: 8 });
  }

  // --- Playing and editing ---

  play() {
    if (this.isPlaying) return;
    this.#drop();
    this.#save();
    this.#place = this.view.place;
    this.#build(this.#page);
    document.body.classList.remove('making');
    this.game.maker = null;
    this.view.roams = false;
    this.view.resize();
    this.game.restart();
    // The view glides from here to the player.
    this.view.look(this.#place, 1);
    emit('sound', { name: 'unfreeze' });
  }

  /** Go back to the desk, with the page as it was before it was played. */
  stop() {
    if (this.isPlaying) this.#edit();
  }

  #edit() {
    this.game.stopRace();
    this.game.maker = this;
    this.view.roams = true;
    document.body.classList.add('making');
    this.view.resize();
    this.#held.clear();
    this.#build(this.#page);
    if (this.#place) this.view.look(this.#place);
    else this.#lookAtAll();
    this.#place = null;
    this.#showTray();
  }

  /** Show the whole page, or as much of it as makes sense. */
  #lookAtAll() {
    const { left, right, bottom, top } = this.#page.size;
    const { width, height } = this.view.stage.getBoundingClientRect();
    const zoom = Math.max((top - bottom + 2.5) / this.view.usualHeight, (((right - left + 4) * height) / width) / this.view.usualHeight);
    this.view.look({ x: (left + right) / 2, y: (bottom + top) / 2, zoom: Math.min(2.6, Math.max(0.8, zoom)) });
  }

  /** Build the level from a page, and leave the view where it is. */
  #build(page) {
    const from = performance.now();
    const { view, game } = this;
    const place = view.place;
    game.levels[0] = levelOf(page);
    game.load(0);
    game.visuals.sketch.finish(); // it is already drawn
    steady(game.level.root);
    view.look(place);
    this.#built = page;
    this.#cost = (performance.now() - from) / 1000;
    this.#wait = this.#cost * BUSY;
  }

  #onFinish({ used, seconds }) {
    if (!this.isPlaying) return;
    const run = { used, seconds: Math.round(seconds * 100) / 100 };
    const isBest = isBetter(run, this.#page.run);
    this.note.textContent = isBest ? 'It can be done! Your run now sets the grades for this page.' : 'Your earlier run was better, and still sets the grades.';
    if (!isBest) return;
    this.#page = this.#shown = { ...this.#page, run };
    this.#unsaved = SAVE_AFTER;
    this.#save();
  }

  // --- What is around the page ---

  #makeBar() {
    this.bar = document.createElement('header');
    this.bar.className = 'maker-bar';
    const add = (className, html, title, onClick) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `maker-button ${className}`;
      el.innerHTML = html;
      el.title = title;
      el.addEventListener('click', onClick);
      this.bar.append(el);
      return el;
    };
    add('icon', GLYPHS.home, 'Back to the game', () => {
      this.#save();
      location.assign(location.pathname);
    }).setAttribute('aria-label', 'Back to the game');
    add('', `${GLYPHS.pages}<span>My pages</span>`, 'All the pages you made, and new ones', () => this.#openPages());
    this.name = document.createElement('input');
    this.name.className = 'maker-name';
    this.name.maxLength = NAME_LENGTH;
    this.name.placeholder = 'Name your page';
    this.name.setAttribute('aria-label', 'Name of this page');
    this.name.addEventListener('input', () => {
      this.#page = { ...this.#page, name: this.name.value };
      this.#shown = { ...this.#shown, name: this.name.value };
      this.#unsaved = SAVE_AFTER;
    });
    this.name.addEventListener('keydown', (e) => e.key === 'Enter' && this.name.blur());
    this.help = document.createElement('p');
    this.help.className = 'maker-help';
    this.help.setAttribute('role', 'status');
    this.bar.append(this.name, this.help);
    this.undoButton = add('icon', GLYPHS.undo, 'Undo (Ctrl+Z)', () => this.#step(this.#done, this.#undone));
    this.redoButton = add('icon', GLYPHS.redo, 'Redo (Ctrl+Y)', () => this.#step(this.#undone, this.#done));
    add('', `${GLYPHS.pens}<span>Pens and rules</span>`, 'What players can draw with, and what the page does', () => {
      this.#drop();
      openSupplies({ page: this.#page, onChange: (page) => this.#commit({ ...page, name: this.#page.name }) });
    });
    add('', `${GLYPHS.share}<span>Share</span>`, 'Get a link to this page', () => this.#openShare());
    add('play', '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.500z"/></svg><span>Play</span>', 'Play this page now (P)', () => this.play());
    document.body.prepend(this.bar);
  }

  /** The buttons at the picked thing, and those that show while the page is played. */
  #makeButtons() {
    this.menu = document.createElement('div');
    this.menu.className = 'maker-menu';
    const add = (icon, title, onClick) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.innerHTML = GLYPHS[icon];
      el.title = title;
      el.setAttribute('aria-label', title);
      el.addEventListener('click', onClick);
      this.menu.append(el);
      return el;
    };
    this.turnButton = add('turn', 'Turn it another way (T)', () => this.#turn());
    this.copyButton = add('copy', 'One more of these (C)', () => this.#copy());
    this.binButton = add('bin', 'Throw it away (Delete)', () => this.#remove());

    this.back = document.createElement('button');
    this.back.type = 'button';
    this.back.className = 'maker-button floating';
    this.back.innerHTML = `${GLYPHS.pens}<span>Back to making</span>`;
    this.back.title = 'Go on changing this page (Esc)';
    this.back.addEventListener('click', () => this.stop());
    this.back.addEventListener('mousedown', (e) => e.preventDefault()); // or Space would press it instead of jumping
    this.view.stage.append(this.back);

    const { report } = this.game;
    this.note = document.createElement('p');
    report.part('earned').after(this.note);
    for (const [text, onClick] of [['Keep making', () => this.stop()], ['Share', () => this.#openShare()]]) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = text;
      el.addEventListener('click', onClick);
      report.part('buttons').append(el);
    }
    on('finish', (result) => this.#onFinish(result));
  }

  #openPages(isFirst = false) {
    this.#drop();
    this.#save();
    openPages({
      shelf: this.shelf, current: this.#page.id, isFirst,
      onOpen: (page) => this.#turnTo(page),
      onNew: (page) => this.#turnTo(page, { isNew: true }),
      onRemove: (id) => {
        this.shelf.remove(id);
        // It stays on the desk, and is a new page if it is changed again.
        if (id === this.#page.id) this.#page = this.#shown = { ...this.#page, id: null };
      },
    });
  }

  /** Turn over to another page, and see all of it. */
  #turnTo(page, options) {
    this.#save();
    this.game.visuals.turnPage(() => {
      this.#place = null;
      this.open(page, options);
      this.#lookAtAll();
    });
  }

  #openShare() {
    this.#drop();
    this.#save();
    openShare({ page: this.#page, onPlay: () => this.play() });
  }

  #say(text, { isBad = false, seconds = TALK } = {}) {
    this.#message = { text, isBad, until: performance.now() + seconds * 1000 };
  }

  #showAll() {
    this.#worries = worriesOf(this.#page);
    this.#showTray();
  }

  #showTray() {
    this.tray.show({ tool: this.#tool, kind: this.#kind, isFull: (k) => !THINGS[k].only || THINGS[k].only > 1 ? !hasRoom(this.#page.things, k) : false });
    this.undoButton.disabled = !this.#done.length;
    this.redoButton.disabled = !this.#undone.length;
  }

  /** What the line at the top says now. */
  #showHelp() {
    const { text, isBad } = this.#helpNow();
    if (this.help.textContent !== text) this.help.textContent = text;
    this.help.classList.toggle('bad', isBad);
  }

  #helpNow() {
    if (this.#message && performance.now() < this.#message.until) return this.#message;
    if (this.#pointed) return { text: `${tipOf(this.#pointed)}.`, isBad: false };
    if (this.#edge) return { text: 'Drag this to make the page larger or smaller.', isBad: false };
    const picked = this.#shown.things[this.#picked];
    if (picked && this.#tool === 'hand') {
      const { name, tip, ways, wayName } = THINGS[picked.k];
      return { text: ways ? `${name}, ${wayName(picked.way ?? 0)}. ${tip}.` : `${name}: ${tip}.`, isBad: false };
    }
    if (this.#tool !== 'hand') return { text: `${tipOf(this.#tool)}. Esc puts it down.`, isBad: false };
    if (this.#worries.length) return { text: this.#worries[0], isBad: true };
    return { text: 'Pick something on the left and click on the page. Scroll to zoom. Press Play whenever you like.', isBad: false };
  }

  // --- Tools ---

  pick(tool) {
    if (THINGS[tool]?.only === 1) {
      // The one that is there already is picked instead.
      const i = this.#page.things.findIndex(({ k }) => k === tool);
      if (i >= 0) {
        this.#drop();
        this.#picked = i;
        this.#say(`This page has its ${THINGS[tool].name.toLowerCase()} already. Drag it where you want it.`);
        const { x, y } = this.#page.things[i];
        this.view.look({ x, y });
        return;
      }
    }
    emit('pick', { tool });
    this.#shown = this.#page;
    this.#drag = null;
    this.#picked = -1;
    this.#tool = this.#tool === tool ? 'hand' : tool;
    this.#showTray();
  }

  /** Let go of everything. */
  #drop() {
    this.#drag = null;
    this.#shown = this.#page;
    this.#tool = 'hand';
    this.#picked = this.#hovered = -1;
    this.#showTray();
  }

  #turn() {
    const thing = this.#page.things[this.#picked];
    if (!thing || !THINGS[thing.k].ways) return;
    this.#commit(withThing(this.#page, this.#picked, turned(thing)));
    emit('sound', { name: 'pick' });
  }

  #copy() {
    const thing = this.#page.things[this.#picked];
    if (!thing) return;
    if (THINGS[thing.k].always || !hasRoom(this.#page.things, thing.k)) {
      this.#refuseFull(thing.k);
      return;
    }
    const { left, right } = boxOf(thing);
    const land = wholeLand(this.#page);
    const { size, things } = this.#page;
    // To its right, or to its left at the edge of the page.
    const side = right + (right - left) > size.right ? -1 : 1;
    const { bottom, top } = boxOf(thing);
    const next = placed({ ...thing }, { x: thing.x + side * Math.max(0.5, right - left), y: THINGS[thing.k].sits === 'loose' ? thing.y : thing.y + (THINGS[thing.k].sits === 'ground' ? (top - bottom) / 2 : 0) }, land, things);
    if (next && this.#commit({ ...this.#page, things: [...things, next] })) {
      this.#picked = this.#page.things.length - 1;
      emit('sound', { name: 'down' });
    }
  }

  #remove() {
    const thing = this.#page.things[this.#picked];
    if (!thing) return;
    if (THINGS[thing.k].always) {
      this.#say(`Every page needs its ${THINGS[thing.k].name.toLowerCase()}.`, { isBad: true });
      emit('sound', { name: 'refuse' });
      return;
    }
    const i = this.#picked;
    this.#picked = this.#hovered = -1;
    this.#commit({ ...this.#page, things: this.#page.things.filter((_, k) => k !== i) });
    emit('sound', { name: 'undo' });
  }

  #refuseFull(k) {
    this.#say(THINGS[k].only === 1 ? `One ${THINGS[k].name.toLowerCase()} is all there can be.` : 'There are as many of those as a page can hold.', { isBad: true });
    emit('sound', { name: 'refuse' });
  }

  // --- The mouse ---

  #listen() {
    const { canvas } = this.overlay;
    canvas.addEventListener('pointerdown', (e) => this.#down(e));
    canvas.addEventListener('pointermove', (e) => this.#move(e));
    canvas.addEventListener('pointerup', (e) => this.#up(e));
    canvas.addEventListener('pointercancel', () => this.#cancel());
    canvas.addEventListener('pointerleave', () => {
      if (this.#drag) return;
      this.#mouse = null;
      this.#edge = null;
      this.#hovered = -1;
      this.#shown = this.#page;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // The view zooms by itself, but listens on the game's own canvas.
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.view.canvas.dispatchEvent(new WheelEvent('wheel', e));
    }, { passive: false });
    // While a page is being made, no key may reach the game.
    window.addEventListener('keydown', (e) => this.#key(e), true);
    window.addEventListener('keyup', (e) => this.#held.delete(e.code), true);
    window.addEventListener('blur', () => this.#held.clear());
    window.addEventListener('pagehide', () => this.#save());
  }

  #down(e) {
    if (this.#drag) return;
    this.name.blur();
    this.overlay.canvas.setPointerCapture(e.pointerId);
    const at = { x: e.clientX, y: e.clientY };
    this.#mouse = at;
    const p = this.view.screenToWorld(at.x, at.y);
    if (e.button) {
      this.#drag = { type: 'pan', from: at, last: at, isRight: e.button === 2 };
      return;
    }
    const picked = this.#page.things[this.#picked];
    const knob = Overlay.knobOf(picked);
    if (knob) {
      const s = this.view.worldToScreen(knob.x, knob.y);
      if (Math.hypot(s.x + 5 - at.x, s.y + 5 - at.y) < REACH) {
        this.#drag = { type: 'stretch', from: at, i: this.#picked, off: { x: knob.x - p.x, y: knob.y - p.y } };
        return;
      }
    }
    const edge = this.#edgeAt(at);
    if (edge) {
      this.#drag = { type: 'edge', from: at, side: edge, start: p };
      return;
    }
    if (LAND_TOOLS.has(this.#tool)) {
      this.#picked = -1;
      this.#drag = { type: 'land', from: at, points: [p] };
      return;
    }
    const i = this.#thingAt(p);
    if (i >= 0) {
      const { x, y } = this.#page.things[i];
      this.#picked = i;
      this.#drag = { type: 'move', from: at, i, off: { x: x - p.x, y: y - p.y } };
      this.#shown = this.#page;
      return;
    }
    this.#picked = -1;
    if (this.#tool === 'hand') {
      this.#drag = { type: 'pan', from: at, last: at };
      return;
    }
    if (!hasRoom(this.#page.things, this.#tool)) {
      this.#refuseFull(this.#tool);
      return;
    }
    if (THINGS[this.#tool].sits === 'area') this.#drag = { type: 'area', from: at, start: p };
    else this.#drag = { type: 'put', from: at };
    this.#hold(p);
  }

  #move(e) {
    const at = { x: e.clientX, y: e.clientY };
    this.#mouse = at;
    const p = this.view.screenToWorld(at.x, at.y);
    const drag = this.#drag;
    if (drag) {
      drag.moved ||= Math.hypot(at.x - drag.from.x, at.y - drag.from.y) > CLICK;
      if (drag.moved || drag.type === 'put') this.#dragTo(drag, at, p);
      return;
    }
    this.#edge = this.#edgeAt(at);
    this.#hovered = this.#edge || LAND_TOOLS.has(this.#tool) ? -1 : this.#thingAt(p);
    const isHolding = THINGS[this.#tool] && this.#hovered < 0 && !this.#edge && THINGS[this.#tool].sits !== 'area' && hasRoom(this.#page.things, this.#tool);
    if (isHolding) this.#hold(p);
    else this.#shown = this.#page;
  }

  #dragTo(drag, at, p) {
    const page = this.#page;
    if (drag.type === 'pan') {
      const from = this.view.screenToWorld(drag.last.x, drag.last.y);
      drag.last = at;
      this.#pan(from.x - p.x, from.y - p.y);
    } else if (drag.type === 'move') {
      const thing = placed(page.things[drag.i], this.#within({ x: p.x + drag.off.x, y: p.y + drag.off.y }), this.#landNow, page.things.filter((_, i) => i !== drag.i));
      drag.isLost = !thing;
      if (thing) this.#shown = withThing(page, drag.i, thing);
    } else if (drag.type === 'stretch') {
      this.#shown = withThing(page, drag.i, stretched(page.things[drag.i], { x: p.x + drag.off.x, y: p.y + drag.off.y }));
    } else if (drag.type === 'edge') this.#shown = this.#resized(drag.side, p);
    else if (drag.type === 'land') {
      const last = drag.points.at(-1);
      if (Math.hypot(p.x - last.x, p.y - last.y) > 0.08) drag.points.push(p);
      drag.area = this.#areaOf(drag);
    } else if (drag.type === 'area') this.#shown = this.#withArea(drag.start, p);
    else this.#hold(p);
  }

  #up() {
    const drag = this.#drag;
    this.#drag = null;
    if (!drag) return;
    const page = this.#shown;
    const count = this.#page.things.length;
    if (drag.type === 'pan') {
      // A right click puts down what is in the hand.
      if (!drag.moved && drag.isRight) this.#drop();
    } else if (drag.type === 'land') this.#finishLand(drag);
    else if (drag.type === 'put' || drag.type === 'area') {
      if (page.things.length === count) {
        this.#say(THINGS[this.#tool].sits === 'pool' ? 'Water needs an open place, not solid ground.' : `${THINGS[this.#tool].name} needs ground under it.`, { isBad: true });
        emit('sound', { name: 'refuse' });
      } else if (this.#commit(page)) {
        this.#picked = count;
        emit('sound', { name: 'down' });
        if (!hasRoom(page.things, this.#tool)) this.pick('hand');
        if (THINGS[page.things[count].k].only === 1) this.#picked = count;
      }
    } else if (drag.moved) {
      if (drag.isLost) this.#say('It needs ground under it, so it stays where it could stand.', { isBad: true });
      if (this.#commit(page)) emit('sound', { name: 'up' });
    }
  }

  #cancel() {
    this.#drag = null;
    this.#shown = this.#page;
  }

  /** Show what is in the hand at a place, as if it had been put there. */
  #hold(p) {
    const thing = placed(make(this.#tool, p), this.#within(p), this.#landNow, this.#page.things);
    this.#shown = thing ? { ...this.#page, things: [...this.#page.things, thing] } : this.#page;
  }

  #withArea(a, b) {
    const thing = make(this.#tool, { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) });
    const { size } = THINGS[this.#tool];
    const from = this.#within({ x: thing.x, y: thing.y });
    const steps = (v, [, least, most]) => Math.min(most, Math.max(least, Math.round(v * 4) / 4));
    const next = { ...thing, x: Math.round(from.x * 4) / 4, y: Math.round(from.y * 4) / 4, w: steps(Math.abs(a.x - b.x), size.w), h: steps(Math.abs(a.y - b.y), size.h) };
    return { ...this.#page, things: [...this.#page.things, next] };
  }

  /** The nearest place on the page. */
  #within({ x, y }) {
    const { left, right, bottom, top } = this.#page.size;
    return { x: Math.min(right, Math.max(left, x)), y: Math.min(top, Math.max(bottom, y)) };
  }

  /** All ground of the page as it was saved. */
  get #landNow() {
    if (this.landOf !== this.#page) [this.landOf, this.land] = [this.#page, wholeLand(this.#page)];
    return this.land;
  }

  #thingAt(p) {
    const reach = 6 / this.view.pixelsPerMetre;
    const isIn = (thing) => {
      const { left, right, bottom, top } = boxOf(thing);
      return p.x > left - reach && p.x < right + reach && p.y > bottom - reach && p.y < top + reach;
    };
    const { things } = this.#page;
    const find = (test) => things.findLastIndex((thing) => isIn(thing) && test(THINGS[thing.k]));
    const solid = find(({ sits }) => sits !== 'area');
    if (solid >= 0) return solid;
    // Things can be put into wind or on coffee, so only the hand takes hold of those.
    return this.#tool === 'hand' ? find(({ sits }) => sits === 'area') : -1;
  }

  #edgeAt({ x, y }) {
    const edges = Object.entries(this.overlay.edges(this.#page));
    return edges.find(([, p]) => Math.hypot(p.x - x, p.y - y) < REACH + 6)?.[0] ?? null;
  }

  #resized(side, p) {
    const { size, ground, things } = this.#page;
    const isAcross = side === 'left' || side === 'right';
    const other = { left: 'right', right: 'left', bottom: 'top', top: 'bottom' }[side];
    const [least, most] = isAcross ? [SMALLEST.width, LARGEST.width] : [SMALLEST.height, LARGEST.height];
    const long = Math.min(most, Math.max(least, Math.round(Math.abs((isAcross ? p.x : p.y) - size[other]))));
    const isPast = isAcross ? (p.x - size[other]) * (size[side] - size[other]) > 0 : (p.y - size[other]) * (size[side] - size[other]) > 0;
    const to = { ...size, [side]: size[other] + Math.sign(size[side] - size[other]) * (isPast ? long : least) };
    const next = { ...this.#page, size: to, ground: refit(ground, size, to) };
    const isIn = ({ x, y }) => x >= to.left && x <= to.right && y >= to.bottom - 0.01 && y <= to.top;
    // The start and the exit come along, and whatever else is off the page now is gone.
    const kept = things.filter((thing) => isIn(thing) || THINGS[thing.k].always)
      .map((thing) => (isIn(thing) ? thing : { ...thing, x: Math.min(to.right - 1, Math.max(to.left + 1, thing.x)), y: Math.min(to.top - 1, Math.max(to.bottom, thing.y)) }));
    return { ...next, things: settled(kept, wholeLand(next)) };
  }

  // --- Ground ---

  /** The ground that a drag with one of its tools makes or takes away, or null. */
  #areaOf({ points, moved }) {
    const [a, b] = [points[0], points.at(-1)];
    const cell = (v) => Math.floor(v);
    if (!moved) return boxArea({ x: cell(a.x), y: cell(a.y), w: 1, h: 1 });
    if (this.#tool !== 'box') return straighten(points);
    const snap = (v) => Math.round(v / STEP) * STEP;
    const [left, right] = [snap(Math.min(a.x, b.x)), snap(Math.max(a.x, b.x))];
    const [bottom, top] = [snap(Math.min(a.y, b.y)), snap(Math.max(a.y, b.y))];
    return right > left && top > bottom ? areaFrom(boxPoints({ left, right, bottom, top })) : null;
  }

  #finishLand(drag) {
    const area = this.#areaOf(drag);
    if (!area) {
      this.#say(this.#tool === 'box' ? 'Drag from one corner to the other.' : 'Draw all the way around, like a circle.', { isBad: true });
      return;
    }
    const { size, ground, things } = this.#page;
    const inside = (g) => refit(g, size, size);
    const next = inside(this.#tool === 'cut' ? cut(ground, area) : add(ground, this.#kind, area));
    if (cornersOf(next) > MOST_CORNERS) {
      this.#say('That is more ground than fits on one page.', { isBad: true });
      return;
    }
    const page = { ...this.#page, ground: next };
    if (this.#commit({ ...page, things: settled(things, wholeLand(page)) })) emit('sound', { name: this.#tool === 'cut' ? 'tear' : 'land' });
  }

  // --- Keys ---

  #key(e) {
    if (document.querySelector('dialog[open]')) return;
    if (this.isPlaying) {
      if (e.code === 'Escape' && !e.repeat) this.stop();
      return;
    }
    // Not even while the player types a name.
    e.stopPropagation();
    if (e.target.matches?.('input')) return;
    const isCommand = e.ctrlKey || e.metaKey;
    if (isCommand && e.code === 'KeyZ') this.#step(...(e.shiftKey ? [this.#undone, this.#done] : [this.#done, this.#undone]));
    else if (isCommand && e.code === 'KeyY') this.#step(this.#undone, this.#done);
    else if (isCommand || e.altKey) return;
    else if (ARROWS[e.code]) this.#held.add(e.code);
    else if (e.repeat) return;
    else if (e.code === 'Escape') this.#drop();
    else if (e.code === 'Delete' || e.code === 'Backspace') this.#remove();
    else if (e.code === 'KeyT') this.#turn();
    else if (e.code === 'KeyC') this.#copy();
    else if (e.code === 'KeyP') this.play();
    else return;
    e.preventDefault();
  }

  // --- Every frame ---

  #pan(x, y) {
    const { place } = this.view;
    const { left, right, bottom, top } = this.#page.size;
    this.view.look({
      x: Math.min(right, Math.max(left, place.x + x)),
      y: Math.min(top, Math.max(bottom, place.y + y)),
    });
  }

  /** The game calls this for every drawn frame while the page is being made. */
  update(realDt) {
    if (this.#held.size) {
      const step = PAN * this.view.place.zoom * realDt;
      const [x, y] = [...this.#held].reduce(([sx, sy], code) => [sx + ARROWS[code][0], sy + ARROWS[code][1]], [0, 0]);
      this.#pan(x * step, y * step);
    }
    this.#wait -= realDt;
    if (this.#built !== this.#shown && (this.#wait <= 0 || !this.#drag)) {
      // Names and hints don't show on the page.
      if (this.#wait <= 0 || this.#shown === this.#page) this.#build(this.#shown);
    }
    if (this.#unsaved && (this.#unsaved -= realDt) <= 0) {
      this.#unsaved = SAVE_AFTER;
      this.#save();
    }
    this.#showHelp();
    this.#showMenu();
    const drag = this.#drag;
    const { canvas } = this.overlay;
    canvas.style.cursor = drag?.type === 'pan' ? 'grabbing' : this.#edge || drag?.type === 'stretch' ? 'pointer' : this.#hovered >= 0 || drag?.type === 'move' ? 'move' : this.#tool === 'hand' ? 'grab' : 'crosshair';
    this.overlay.draw({
      page: this.#shown,
      picked: this.#shown.things[this.#picked] ?? null,
      hovered: drag ? null : this.#page.things[this.#hovered] ?? null,
      grid: LAND_TOOLS.has(this.#tool),
      shape: drag?.type === 'land' ? { points: this.#tool === 'box' ? null : drag.points, area: drag.area, kind: this.#tool === 'cut' ? 'cut' : this.#kind } : null,
      edge: drag?.type === 'edge' ? drag.side : this.#edge,
    });
  }

  /** The buttons over the picked thing. */
  #showMenu() {
    const thing = this.#shown.things[this.#picked];
    // With something in the hand they would be in the way of putting down the next one.
    this.menu.hidden = !thing || this.#tool !== 'hand' || Boolean(this.#drag?.moved);
    if (this.menu.hidden) return;
    const { always, ways, only } = THINGS[thing.k];
    this.turnButton.hidden = !ways;
    this.copyButton.hidden = Boolean(always) || only === 1;
    this.binButton.hidden = Boolean(always);
    if (always) {
      this.menu.hidden = true;
      return;
    }
    const { left, right, top } = boxOf(thing);
    const { x, y } = this.view.worldToScreen((left + right) / 2, top);
    const box = this.view.stage.getBoundingClientRect();
    this.menu.style.left = `${Math.min(box.width - 70, Math.max(70, x - box.left))}px`;
    this.menu.style.top = `${Math.min(box.height - 20, Math.max(56, y - box.top - 14))}px`;
  }
}

const withThing = (page, i, thing) => ({ ...page, things: page.things.map((t, k) => (k === i ? thing : t)) });

/** Give everything the same grain each time it is built, or the colours would flicker with every change. */
function steady(root) {
  root.updateWorldMatrix(true, true);
  root.traverse(({ material, matrixWorld, geometry }) => {
    if (!material?.uniforms?.seed) return;
    const [x, y] = geometry.attributes.position?.array ?? [0, 0];
    const n = Math.sin(matrixWorld.elements[12] * 12.9 + matrixWorld.elements[13] * 78.2 + x * 37.7 + y * 11.3) * 43758.5;
    material.uniforms.seed.value = (n - Math.floor(n)) * 40;
  });
}

/**
 * The graphics card forgets a shader once nothing uses it, and working it out again takes longer than all the rest.
 * The page is thrown away and built again all the time, so these hold on to its shaders.
 */
function keepWarm({ renderer, scene, camera }) {
  const group = new THREE.Group();
  const square = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  group.add(outlinedShape(square, 0xffffff), outlinedShape(square, 0xffffff, { movable: true }));
  group.add(new THREE.Mesh(fillGeometry(square), lineMaterial(0xffffff)), new THREE.Mesh(lineGeometry(square, 0.1), lineMaterial(0xffffff)));
  group.visible = false;
  scene.add(group);
  renderer.compile(group, camera, scene);
}
