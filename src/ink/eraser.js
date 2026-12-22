import { dist } from './geometry.js';

const PRESS_REACH = 0.3; // metres from a sketch at which a click still rubs it out
const DRAG_REACH = 0.15; // the same while dragging, which has to touch it more exactly
const STEP = 0.1;

export const ERASER_WIDTH = DRAG_REACH * 2;

/** Rubs out pencil sketches, whole ones at a time. Ink can't be erased. A tool for Drawing. */
export class Eraser {
  #at = null;

  /**
   * @param rubOut removes the sketch within reach of a place, if any, and tells whether there was one
   * @param isInk tells whether there is ink at a place
   */
  constructor({ rubOut, isInk }) {
    this.rubOut = rubOut;
    this.isInk = isInk;
  }

  /** Gives false on ink, so that the player sees that it can't be erased. */
  press(at) {
    if (!this.rubOut(at, PRESS_REACH) && this.isInk(at)) return false;
    this.#at = at;
    return true;
  }

  move(to) {
    const from = this.#at;
    const steps = Math.ceil(dist(from, to) / STEP);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      while (this.rubOut(at, DRAG_REACH));
    }
    this.#at = to;
  }

  hold() {}

  release() {
    this.#at = null;
  }
}
