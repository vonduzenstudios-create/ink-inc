import { createPaper, page } from '../art/page.js';
import { Doodles } from './doodles.js';
import { Sketch } from './sketch.js';

/**
 * Everything that makes the world look like a living notebook page.
 * It only watches the game. Nothing here changes how the game plays.
 */
export class Visuals {
  #physics;
  #view;
  #loop;
  #getPlayer;

  /** getPlayer returns anything with x and y. */
  constructor({ physics, view, loop, getPlayer }) {
    this.#physics = physics;
    this.#view = view;
    this.#loop = loop;
    this.#getPlayer = getPlayer;
    view.scene.add(createPaper());
    this.doodles = new Doodles();
    view.scene.add(this.doodles.root);
    this.sketch = new Sketch(view.scene);
  }

  /** Call when a level has been built and the camera is in place. The page draws itself in. */
  openPage(level) {
    const { bounds } = level;
    printPage(bounds);
    this.doodles.place(this.#physics, bounds);
    // The doodles are drawn along with the level.
    level.root.add(this.doodles.root);
    const { x, y } = this.#view.camera.position;
    this.sketch.start(level.root, { x, y, width: this.#view.width, height: this.#view.height });
  }

  render(alpha, realDt) {
    this.sketch.update(realDt);
    this.doodles.update(realDt * this.#loop.timeScale, this.#getPlayer());
  }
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
