import { createPaper, dyeWater, page } from '../art/page.js';
import { INK } from '../art/palette.js';
import { on } from '../core/events.js';
import { PRINTED } from '../core/view.js';
import { worn } from '../looks/worn.js';
import { Cursor } from './cursor.js';
import { Doodles } from './doodles.js';
import { Knocks } from './knocks.js';
import { PageTurn } from './pageTurn.js';
import { Sketch } from './sketch.js';
import { Splats } from './splats.js';

// A jump on flat ground lands at just under 16, so only real drops leave a splat.
const SPLAT_LANDING = 16.8;
const SPLAT_KNOCK = 10;
const YOLK = 0xf2b632;

/**
 * Everything that makes the world look like a living notebook page.
 * It only watches the game. Nothing here changes how the game plays.
 */
export class Visuals {
  /** Set to true to leave the page in colour while time slows down. */
  keepsColor = false;
  #view;
  #loop;
  #getPlayer;

  /** getPlayer returns the current player, with a position and a body. */
  constructor({ view, loop, getPlayer }) {
    this.#view = view;
    this.#loop = loop;
    this.#getPlayer = getPlayer;
    const paper = createPaper();
    paper.layers.set(PRINTED);
    view.scene.add(paper);
    this.doodles = new Doodles();
    view.scene.add(this.doodles.root);
    this.sketch = new Sketch(view.scene);
    this.splats = new Splats();
    view.scene.add(this.splats.root);
    this.knocks = new Knocks();
    this.page = new PageTurn(view);
    this.cursor = new Cursor(view);
    on('land', (e) => this.#onLand(e));
    on('splat', ({ x, y, size, color }) => this.#onSplat(x, y, size, color));
    on('crack', ({ x, y, size = 0.5 }) => this.splats.add(x, y, 1 + size, YOLK));
    for (const type of ['snap', 'pop']) on(type, ({ x, y, color }) => this.splats.add(x, y, 1.1, color));
  }

  /** Call when a level has been built and the camera is in place. The page draws itself in. */
  openPage(level, physics) {
    const { bounds } = level;
    this.reset();
    printPage(bounds);
    paintSky(level.look?.sky);
    dyeWater(level.look?.water ?? null);
    this.knocks.world = physics.world;
    this.doodles.place(physics, bounds, level.look?.doodles ?? undefined);
    // The doodles are drawn along with the level.
    level.root.add(this.doodles.root);
    const { x, y } = this.#view.camera.position;
    this.sketch.start(level.root, { x, y, width: this.#view.width, height: this.#view.height });
  }

  /**
   * Turn to another level. swap() must replace the old level with the new one before it returns.
   * Resolves once the old page is off the screen.
   */
  turnPage(swap) {
    const turned = this.page.start();
    swap();
    this.sketch.hold(0.7); // so the pen isn't drawing underneath the old page
    return turned;
  }

  fixedUpdate() {
    this.knocks.watch(this.#getPlayer().body, ({ x, y, speed }) => {
      this.knocks.spread(x, y, Math.min(1.2, speed / 11));
      if (speed > SPLAT_KNOCK) this.splats.add(x, y, Math.min(1.5, speed / 12), INK, worn().splat);
    });
  }

  render(alpha, realDt) {
    const dt = realDt * this.#loop.timeScale;
    const drain = this.#loop.targetTimeScale < 1 && !this.keepsColor ? 1 : 0;
    page.drain.value += (drain - page.drain.value) * (1 - Math.exp(-realDt * 9));
    this.knocks.update(dt);
    this.splats.update(Math.max(dt, realDt)); // it also dries while time stands still for drawing
    this.page.update(realDt);
    this.cursor.update();
    this.sketch.update(realDt);
    this.doodles.update(dt, this.#getPlayer().position);
  }

  /** A fresh try at the same page: the ink that was spilled is gone. */
  reset() {
    this.splats.clear();
    this.knocks.clear();
  }

  #onSplat(x, y, size, color) {
    if (size > 1) this.knocks.spread(x, y, 1);
    this.splats.add(x, y, size, color, worn().splat);
  }

  #onLand({ x, y, speed }) {
    if (speed > 6) this.knocks.spread(x, y, speed / 15);
    if (speed > SPLAT_LANDING) this.splats.add(x, y, 1.2, INK, worn().splat);
  }
}

/** Wash the paper in the colours of the level's theme (see art/themes/index.js). */
function paintSky({ amount, low, high, stars } = { amount: 0 }) {
  const { sky } = page;
  sky.amount.value = Number(amount);
  if (!sky.amount.value) return;
  sky.low.value.set(low);
  sky.high.value.set(high);
  sky.starry.value = stars === null ? 0 : 1;
  if (stars !== null) sky.stars.value.set(stars);
}

/** Lay out the page's edges and stains. The same level always gets the same page. */
function printPage({ left, right, top, bottom }) {
  page.corner.value.set(left, top);
  let n = Math.abs(left * 7.3 + right * 3.1 + top) + 1;
  const random = (min, max) => {
    n = (n * 16807) % 2147483647;
    return min + (max - min) * ((n * 0.61803) % 1);
  };
  for (const ring of page.rings.value) {
    ring.set(random(left + 5, right - 3), random(bottom + 4, top - 3), random(1.3, 1.7));
  }
  for (const smudge of page.smudges.value) {
    smudge.set(random(left + 4, right - 3), random(bottom + 4, top - 2), random(1.2, 2.2), random(-0.5, 0.5));
  }
}
