import * as THREE from 'three';
import { createDesk } from '../art/desk.js';
import { PAPER } from '../art/palette.js';

/** The three.js layer of what is printed on the page, which folds with it. Loose things are on layer 0. */
export const PRINTED = 1;
/** The player's layer on a page that folds, because they are never bent with the paper. */
export const FIGURE = 2;

const VIEW_HEIGHT = 13; // metres visible from top to bottom
const MIN_VIEW_WIDTH = 16; // narrow windows zoom out to keep at least this much

const NEAREST = 0.5; // share of the usual height that shows when zoomed all the way in
const FARTHEST = 1.6; // and all the way out
const ROAMING = 4.5; // the same while a page is being made
const PAST_EDGE = 4; // metres past the level's bounds that zooming out may show
const SCROLL = Math.LN2 / 500; // five notches of a mouse wheel, 100 each, zoom in twice as close
const PINCH = 6; // a pinch on a trackpad scrolls much less than a wheel
const LINE = 33; // pixels in a line, for browsers that scroll by lines
const EDGE_ROOM = 1.5; // metres kept between the followed point and the edge of the window
const LIFTED = 0.25; // how much smaller a tipped page looks, as a share of the sine of its tilt
const WALK_BACK = 5; // metres the followed point moves while the view mostly returns to it

/**
 * Renderer, scene and a flat camera that follows a point. Scrolling zooms toward the mouse, so
 * the view can sit to one side of that point until it moves on.
 */
export class View {
  /** The part of the page under the toolbar, which the game fills. Things that lie over the game go in it. */
  stage = document.createElement('div');
  /** Where that is in the window, in pixels. */
  #box = { left: 0, top: 0, width: 1, height: 1 };
  /** Draws something over the finished frame, such as a turning page. */
  overlay = null;
  /** Draws the scene in another way than all at once, such as folded (see fold/foldArt.js). */
  painter = null;
  /** True while a page is being made: then the view goes wherever it is put, and much farther out. */
  roams = false;
  /** A scene that is shown instead of the game: { root, camera } (see story/theater.js). */
  show = null;
  #zoom = 1; // share of the usual height that shows now
  #zoomGoal = 1;
  #pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  #tilt = 0; // radians that the page is tipped, right side down
  #shrink = 1; // how large it looks for that
  #desk = createDesk();
  // Some people get sick when everything on the screen turns. For them only gravity does.
  #keepsLevel = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
  #aside = { x: 0, y: 0 }; // how far the view is from the followed point
  #arrival = null; // { from, age, seconds } while the view moves back from somewhere
  #target = null; // the followed point, as it was last

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
    this.stage.className = 'stage';
    this.stage.append(this.renderer.domElement);
    document.body.append(this.stage);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PAPER);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.camera.position.z = 50;
    this.camera.layers.enable(PRINTED);
    this.camera.layers.enable(FIGURE);
    this.scene.add(this.#desk.mesh);

    window.addEventListener('resize', () => this.resize());
    // The toolbar can grow, too. This comes after a frame was drawn, and a new size wipes it.
    new ResizeObserver(() => this.resize() && this.render()).observe(this.stage);
    window.addEventListener('pointermove', (e) => e.isPrimary && this.#point(e));
    // Not passive, so that a pinch doesn't zoom the whole web page.
    this.canvas.addEventListener('wheel', (e) => this.#scroll(e), { passive: false });
    this.resize();
  }

  /** Fill the stage. True if its size had changed. */
  resize() {
    const { left, top, width, height } = this.stage.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio, 2);
    const old = this.#box;
    this.#box = { left, top, width: Math.max(1, width), height: Math.max(1, height) };
    if (old.width === this.#box.width && old.height === this.#box.height && ratio === this.renderer.getPixelRatio()) return false;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.#box.width, this.#box.height);
    this.#frame();
    return true;
  }

  /** Set how much of the world shows. */
  #frame() {
    const { width: w, height: h } = this.#box;
    this.usualHeight = Math.max(VIEW_HEIGHT, (MIN_VIEW_WIDTH * h) / w);
    this.height = this.usualHeight * this.#zoom;
    this.width = (this.height * w) / h;
    Object.assign(this.camera, {
      left: -this.width / 2,
      right: this.width / 2,
      top: this.height / 2,
      bottom: -this.height / 2,
    });
    this.camera.zoom = this.#shrink;
    this.camera.updateProjectionMatrix();
    this.#desk.uniforms.extent.value.set(this.width / 2, this.height / 2);
  }

  /**
   * Show the page tipped by some radians, right side down. It turns around the middle of the view and
   * is cut off where the view of a level page ends, so nothing shows that didn't before.
   */
  tip(angle) {
    const shown = this.#keepsLevel.matches ? 0 : angle;
    if (shown === this.#tilt) return;
    this.#tilt = shown;
    this.#shrink = 1 / (1 + LIFTED * Math.abs(Math.sin(shown)));
    this.camera.rotation.z = shown; // the page turns one way when the camera turns the other
    this.camera.zoom = this.#shrink;
    this.camera.updateProjectionMatrix();
    const { mesh, uniforms } = this.#desk;
    mesh.visible = shown !== 0;
    uniforms.angle.value = shown;
    uniforms.zoom.value = this.#shrink;
  }

  /**
   * Ease the camera toward a point, without showing past the level's bounds. With still, the page
   * holds still under the mouse instead: it can zoom, but what is under the mouse stays there.
   */
  follow(target, bounds, realDt, { still = false } = {}) {
    if (this.#arrival) {
      if (!still) this.#arrive(target, bounds, realDt);
      return;
    }
    this.#ease(target, bounds, realDt, still);
    if (still) return;
    const moved = this.#target ? Math.hypot(target.x - this.#target.x, target.y - this.#target.y) : 0;
    this.#target = { x: target.x, y: target.y };
    const stay = Math.exp(-moved / WALK_BACK);
    const goal = this.#settle(target, bounds, { x: this.#aside.x * stay, y: this.#aside.y * stay });
    const k = 1 - Math.exp(-realDt * 5);
    this.camera.position.x += (goal.x - this.camera.position.x) * k;
    this.camera.position.y += (goal.y - this.camera.position.y) * k;
  }

  /** Move from where the view was put with look() to the usual view of the followed point, in some seconds. */
  arrive(seconds) {
    this.#arrival = { from: this.place, age: 0, seconds };
  }

  #arrive(target, bounds, realDt) {
    const arrival = this.#arrival;
    const { from, seconds } = arrival;
    arrival.age += realDt;
    const t = Math.min(1, arrival.age / seconds);
    this.snap(target, bounds, 1);
    this.#arrival = t < 1 ? arrival : null;
    const { x, y } = this.camera.position;
    this.#zoom = from.zoom ** (1 - t * t * (3 - 2 * t));
    // Sideways in step with the zoom, so that it looks like one move.
    const share = from.zoom === 1 ? 1 - t : (1 - this.#zoom) / (1 - from.zoom);
    this.camera.position.x = x + (from.x - x) * share;
    this.camera.position.y = y + (from.y - y) * share;
    this.#frame();
  }

  /** Jump straight to a point. The zoom stays as it is, unless another one is given. */
  snap(target, bounds, zoom = this.#zoomGoal) {
    this.#arrival = null;
    this.#aside = { x: 0, y: 0 };
    this.#target = null;
    this.#zoom = this.#zoomGoal = Math.min(zoom, this.#farthest(bounds));
    this.#frame();
    const goal = this.#settle(target, bounds, this.#aside);
    this.camera.position.x = goal.x;
    this.camera.position.y = goal.y;
  }

  /** Where the view is now: { x, y, zoom }, with a zoom of 1 for the usual one and more for farther out. */
  get place() {
    return { x: this.camera.position.x, y: this.camera.position.y, zoom: this.#zoom };
  }

  /** Put the view somewhere. It goes on from there to the zoom `toward`. */
  look({ x, y, zoom = this.#zoom }, toward = zoom) {
    this.#arrival = null;
    this.camera.position.x = x;
    this.camera.position.y = y;
    this.#zoom = zoom;
    this.#zoomGoal = toward;
    this.#aside = { x: 0, y: 0 };
    this.#target = null;
    this.#frame();
  }

  /** Window pixels to world metres. */
  screenToWorld(clientX, clientY) {
    const { left, top, width, height } = this.#box;
    const x = (((clientX - left) / width - 0.5) * this.width) / this.#shrink;
    const y = ((0.5 - (clientY - top) / height) * this.height) / this.#shrink;
    const [cos, sin] = [Math.cos(this.#tilt), Math.sin(this.#tilt)];
    return { x: this.camera.position.x + x * cos - y * sin, y: this.camera.position.y + x * sin + y * cos };
  }

  /** World metres to window pixels. */
  worldToScreen(x, y) {
    const { left, top, width, height } = this.#box;
    const [dx, dy] = [(x - this.camera.position.x) * this.#shrink, (y - this.camera.position.y) * this.#shrink];
    const [cos, sin] = [Math.cos(this.#tilt), Math.sin(this.#tilt)];
    return {
      x: left + ((dx * cos + dy * sin) / this.width + 0.5) * width,
      y: top + (0.5 - (dy * cos - dx * sin) / this.height) * height,
    };
  }

  /** How many pixels of the window one metre takes up. */
  get pixelsPerMetre() {
    return (this.#box.height / this.height) * this.#shrink;
  }

  render() {
    if (this.show) {
      this.renderer.render(this.show.root, this.show.camera);
      return; // a page that is still turning waits, like the rest of the game
    }
    if (this.painter) this.painter(this);
    else this.renderer.render(this.scene, this.camera);
    this.overlay?.();
  }

  #point({ clientX, clientY }) {
    this.#pointer = { x: clientX, y: clientY };
  }

  #scroll(e) {
    e.preventDefault();
    this.#point(e);
    const pixels = e.deltaY * (e.deltaMode ? LINE : 1) * (e.ctrlKey ? PINCH : 1);
    const before = this.#zoomGoal;
    const after = before * Math.exp(Math.min(150, Math.max(-150, pixels)) * SCROLL);
    // Stop at the usual zoom on the way past, so it is easy to get back to.
    const passed = (before - 1) * (after - 1) < 0;
    this.#zoomGoal = passed ? 1 : Math.min(this.roams ? ROAMING : FARTHEST, Math.max(NEAREST, after));
  }

  /** Bring the zoom closer to where scrolling has put it, around the mouse. */
  #ease(target, bounds, realDt, still) {
    this.#zoomGoal = Math.min(this.#zoomGoal, this.#farthest(bounds));
    if (this.#zoom === this.#zoomGoal) return;
    const goal = { x: target.x + this.#aside.x, y: target.y + this.#aside.y };
    const under = this.screenToWorld(this.#pointer.x, this.#pointer.y);
    this.#zoom += (this.#zoomGoal - this.#zoom) * (1 - Math.exp(-realDt * 14));
    if (Math.abs(this.#zoomGoal - this.#zoom) < 0.001) this.#zoom = this.#zoomGoal;
    this.#frame();
    const now = this.screenToWorld(this.#pointer.x, this.#pointer.y);
    const shift = { x: under.x - now.x, y: under.y - now.y };
    const next = this.#settle(target, bounds, { x: this.#aside.x + shift.x, y: this.#aside.y + shift.y });
    // Move only as far as the view can stay, or it would slide back right after.
    if (!still) Object.assign(shift, { x: next.x - goal.x, y: next.y - goal.y });
    this.camera.position.x += shift.x;
    this.camera.position.y += shift.y;
  }

  /** How far out a level can be zoomed. Its artwork ends a little past its bounds. */
  #farthest(b) {
    if (this.roams) return ROAMING;
    const high = b.top - b.bottom + 2 * PAST_EDGE;
    const wide = ((b.right - b.left + 2 * PAST_EDGE) * this.#box.height) / this.#box.width;
    return Math.max(1, Math.min(FARTHEST, high / this.usualHeight, wide / this.usualHeight));
  }

  /**
   * Where the camera should be to follow a point from aside. Zoomed in, that is within what the
   * usual zoom would show, and near enough to keep the point in the window.
   */
  #settle(target, bounds, aside) {
    const usual = clampView(target, bounds, this.width / this.#zoom, this.usualHeight);
    const place = (axis, size) => {
      const near = Math.max(0, size / 2 - EDGE_ROOM);
      const spare = Math.max(0, (size / this.#zoom - size) / 2);
      const at = target[axis] + clampToRange(aside[axis], -near, near);
      return clampToRange(at, usual[axis] - spare, usual[axis] + spare);
    };
    const goal = clampView({ x: place('x', this.width), y: place('y', this.height) }, bounds, this.width, this.height);
    this.#aside = { x: goal.x - target.x, y: goal.y - target.y };
    return goal;
  }
}

/** The middle of a view of some size that is nearest to a point and shows nothing past the bounds. */
function clampView({ x, y }, b, width, height) {
  return {
    x: clampToRange(x, b.left + width / 2, b.right - width / 2),
    y: clampToRange(y, b.bottom + height / 2, b.top - height / 2),
  };
}

function clampToRange(v, min, max) {
  return min > max ? (min + max) / 2 : Math.min(Math.max(v, min), max);
}
