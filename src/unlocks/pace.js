const TO_START = 0.9; // seconds until someone starts to read
const PER_WORD = 0.27;
const REST = 2.2; // seconds that the end stands still before it all starts over

/** How long a text has to stay for everybody to read it, in seconds. */
export const readingTime = (text) => TO_START + text.split(/\s+/).length * PER_WORD;

/**
 * Keeps a demonstration and its texts together. A step doesn't start before the text of the one
 * before could be read: until then the picture waits. After the last one it starts over.
 */
export class Pace {
  step = 0;
  #at;
  #needs;
  #shown = 0; // seconds that this step's text has been there

  /** @param at the second in which each step starts */
  constructor(at, steps, duration) {
    this.#at = at;
    this.#needs = steps.map(readingTime);
    this.duration = duration;
  }

  /** Go to a step. Returns the second to show. */
  go(step) {
    this.step = Math.max(0, Math.min(this.#at.length - 1, step));
    this.#shown = 0;
    return this.step ? this.#at[this.step] : 0;
  }

  /**
   * Call for each drawn frame with the time of the picture. Returns { wait } to say if the picture
   * has to stand still now, and `seek` if it has to jump somewhere.
   */
  update(time, dt) {
    this.#shown += dt;
    const isRead = this.#shown >= this.#needs[this.step];
    const next = this.#at[this.step + 1];
    if (next === undefined) {
      const isOver = time >= this.duration;
      if (isOver) this.#rested += dt;
      if (isOver && isRead && this.#rested >= REST) return { wait: false, seek: this.go(0) };
      if (!isOver) this.#rested = 0;
      return { wait: false };
    }
    if (time < next) return { wait: false };
    if (!isRead) return { wait: true };
    this.step++;
    this.#shown = 0;
    return { wait: false };
  }

  #rested = 0;
}
