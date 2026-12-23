import * as THREE from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { ACCENT, INK } from '../art/palette.js';
import { emit } from './events.js';

const REACH = { x: 0.8, y: 1.6 }; // how near the feet have to come
const POLE = 2.2;
const RISE = 7;
const CENTRE = 0.85; // metres from the ground to the middle of a player who starts there

/**
 * A ribbon on a pole that marks how far the player got on a big page. Whoever passed it starts over from
 * there after a death. (x, y) is on the ground.
 */
export class Bookmark {
  group = new THREE.Group();
  isReached = false;
  #ribbon;
  #up = 0;

  constructor({ x, y }) {
    this.x = x;
    this.y = y;
    this.group.position.set(x, y, -1.5);
    const pole = new THREE.Mesh(lineGeometry([{ x: 0, y: 0 }, { x: 0, y: POLE }], 0.12), lineMaterial(INK));
    const ribbon = [{ x: 0, y: 0 }, { x: 1.05, y: 0 }, { x: 0.78, y: 0.31 }, { x: 1.05, y: 0.62 }, { x: 0, y: 0.62 }];
    this.#ribbon = outlinedShape(ribbon, ACCENT, { movable: true, line: 0.11, inner: 0.05, gap: 0.12 });
    this.#ribbon.position.z = 0.01;
    this.group.add(pole, this.#ribbon);
    this.#pose();
  }

  /** Where the middle of the player is when they come back here. */
  get spawn() {
    return { x: this.x, y: this.y + CENTRE };
  }

  /** True for feet that pass by here. */
  isNear({ x, y }) {
    return Math.abs(x - this.x) < REACH.x && y > this.y - 0.3 && y < this.y + REACH.y;
  }

  /** Run the ribbon up the pole. */
  reach() {
    if (this.isReached) return;
    this.isReached = true;
    emit('bookmark', { x: this.x, y: this.y });
  }

  reset() {
    this.isReached = false;
    this.#up = 0;
    this.#pose();
  }

  update(dt) {
    this.#up += (Number(this.isReached) - this.#up) * (1 - Math.exp(-dt * RISE));
    this.#pose();
  }

  #pose() {
    // Until then it hangs down the pole like an unused one.
    this.#ribbon.position.y = 0.95 + (POLE - 0.65 - 0.95) * this.#up;
    this.#ribbon.rotation.z = -1.35 * (1 - this.#up);
    this.#ribbon.scale.setScalar(0.7 + 0.3 * this.#up);
  }
}
