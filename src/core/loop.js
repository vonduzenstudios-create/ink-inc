export const FIXED_DT = 1 / 60;
const MAX_FRAME = 0.1;

/**
 * Fixed-step game loop. Slow motion runs fewer steps per real second rather than
 * shorter ones, so the simulation gives the same result at any time scale.
 */
export class Loop {
  /** Current speed of game time. 1 is normal. */
  timeScale = 1;
  /** timeScale eases toward this. */
  targetTimeScale = 1;

  #accumulator = 0;
  #last = null;

  constructor({ beginFrame = () => {}, fixedUpdate, render }) {
    this.beginFrame = beginFrame;
    this.fixedUpdate = fixedUpdate;
    this.render = render;
  }

  /** Call once per animation frame with the time in milliseconds. */
  frame(now) {
    const realDt = this.#last === null ? 0 : Math.min((now - this.#last) / 1000, MAX_FRAME);
    this.#last = now;
    this.advance(realDt);
  }

  advance(realDt) {
    this.beginFrame(realDt);
    this.timeScale += (this.targetTimeScale - this.timeScale) * (1 - Math.exp(-realDt * 18));
    if (Math.abs(this.targetTimeScale - this.timeScale) < 0.005) this.timeScale = this.targetTimeScale; // so it can really stop
    this.#accumulator += realDt * this.timeScale;
    while (this.#accumulator >= FIXED_DT) {
      this.#accumulator -= FIXED_DT;
      this.fixedUpdate(FIXED_DT);
    }
    this.render(this.#accumulator / FIXED_DT, realDt);
  }
}
