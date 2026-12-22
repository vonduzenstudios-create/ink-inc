const KEY = 'ink-inc.best';

/** The best share of ink left on each level, kept in the browser. */
export class Progress {
  #best;

  constructor(storage = safeStorage()) {
    this.storage = storage;
    try {
      this.#best = JSON.parse(storage?.getItem(KEY)) ?? {};
    } catch {
      this.#best = {};
    }
  }

  /** Best share for a level, or null if it hasn't been finished. */
  best(id) {
    return this.#best[id] ?? null;
  }

  /** Save a run. Returns true if it beats the best one so far. */
  record(id, share) {
    if (share <= (this.best(id) ?? -1)) return false;
    this.#best[id] = share;
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.#best));
    } catch {
      // Private windows can refuse to store anything. The run still counts until the tab closes.
    }
    return true;
  }
}

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
