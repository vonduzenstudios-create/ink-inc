import { SOUNDS } from './sounds.js';
import { finish, seamless } from './synth.js';

/** The samples of a sound that is made in code. */
export function samplesOf(name, version = 0) {
  const { make, peak, loop = false, overlap } = SOUNDS[name];
  return finish(loop ? seamless(make(version), overlap) : make(version), peak, loop);
}

/** Works out every sound in the background when the game starts, because that takes about a second. */
export class Samples {
  /** Resolves once they are all there. */
  ready;
  #made = new Map(); // by sound: the samples of each version

  constructor() {
    const names = Object.keys(SOUNDS).filter((name) => SOUNDS[name].make);
    this.ready = new Promise((resolve) => {
      const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { name, versions } }) => {
        this.#made.set(name, versions);
        if (this.#made.size < names.length) return;
        worker.terminate();
        resolve();
      };
      worker.onerror = () => {
        // Then they are made here, one at a time, whenever one is first heard.
        this.#made = null;
        resolve();
      };
      worker.postMessage(names);
    });
  }

  /** A list with the samples of each version, or null if they aren't there yet. */
  of(name) {
    return this.#made ? (this.#made.get(name) ?? null) : versionsOf(name);
  }
}

export const versionsOf = (name) => Array.from({ length: SOUNDS[name].versions ?? 1 }, (_, v) => samplesOf(name, v));
