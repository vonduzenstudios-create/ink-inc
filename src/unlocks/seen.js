const KEY = 'ink-inc.lessons';

/** Which lessons the player has had, kept in the browser. */
export class Seen {
  #ids;
  #storage;

  constructor(storage = safeStorage()) {
    this.#storage = storage;
    try {
      const saved = JSON.parse(storage?.getItem(KEY));
      this.#ids = new Set(Array.isArray(saved) ? saved : []);
    } catch {
      this.#ids = new Set();
    }
  }

  has(id) {
    return this.#ids.has(id);
  }

  add(id) {
    this.#ids.add(id);
    try {
      this.#storage?.setItem(KEY, JSON.stringify([...this.#ids]));
    } catch {
      // Private windows can refuse to store anything. Then it is explained again next time.
    }
  }
}

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
