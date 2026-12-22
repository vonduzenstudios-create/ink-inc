const LOUDER = 1.4; // times as loud as the last one, for a sound to be let in right behind it
const FADES = 0.25; // seconds in which a crowd is forgotten, to a third
const SOFTEST = 0.012; // nobody would hear anything below this

/**
 * Decides what is heard when much happens at once. The first and the loudest things come through,
 * and the more there is, the less each one adds, so a heap that collapses is a rumble and not a roar.
 */
export class Crowd {
  #last = new Map(); // by sound: when it was played, and how loud
  #size = 0;
  #at = 0;

  /** How loud a sound may be that wants to start now, or 0 to leave it out. now is in seconds. */
  admit(name, { gap = 0.04, crowded = false }, gain, now) {
    if (gain < SOFTEST) return 0;
    const last = this.#last.get(name);
    if (last && now - last.at < gap && gain < last.gain * LOUDER) return 0;
    let allowed = gain;
    if (crowded) {
      this.#size *= Math.exp(-Math.max(0, now - this.#at) / FADES);
      this.#at = now;
      allowed = gain / Math.sqrt(1 + this.#size * 2.5);
      this.#size += gain;
      if (allowed < SOFTEST) return 0;
    }
    this.#last.set(name, { at: now, gain });
    return allowed;
  }

  clear() {
    this.#last.clear();
    this.#size = 0;
  }
}
