import { INK_POINTS } from '../scores/rules.js';

const KEY = 'ink-inc.best-scores';
const PLACE_KEY = 'ink-inc.place';
const OLD_KEY = 'ink-inc.best'; // from before time counted: shares of ink left, from 0 to 1

/** The best score on each level and where the player left off, kept in the browser. */
export class Progress {
  #best;
  #place = null;

  constructor(storage = safeStorage()) {
    this.storage = storage;
    try {
      this.#best = JSON.parse(storage?.getItem(KEY)) ?? fromShares(JSON.parse(storage?.getItem(OLD_KEY)));
    } catch {
      this.#best = {};
    }
    try {
      this.#place = storage?.getItem(PLACE_KEY) ?? null;
    } catch {
      // Then they go on at the first level that isn't finished.
    }
  }

  /** The id of the level that the player goes on with, or null. */
  get place() {
    return this.#place;
  }

  set place(id) {
    this.#place = id;
    try {
      this.storage?.setItem(PLACE_KEY, id);
    } catch {
      // As with the best scores.
    }
  }

  /** Best points for a level, or null if it hasn't been finished. */
  best(id) {
    return this.#best[id] ?? null;
  }

  /** Save a run. Returns true if it beats the best one so far. */
  record(id, points) {
    if (points <= (this.best(id) ?? -1)) return false;
    this.#best[id] = points;
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.#best));
    } catch {
      // Private windows can refuse to store anything. The run still counts until the tab closes.
    }
    return true;
  }
}

/** Old best runs keep their points for ink. Their time wasn't measured. */
const fromShares = (shares) =>
  Object.fromEntries(Object.entries(shares ?? {}).map(([id, share]) => [id, Math.floor(share * INK_POINTS)]));

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
