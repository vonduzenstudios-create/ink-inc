import { copyOf, readPage } from './page.js';

const KEY = 'ink-inc.own-pages';
const OPEN = 'ink-inc.own-page-open';

/** The pages that a player has made, kept in the browser. */
export class Shelf {
  #storage;
  #pages = [];
  /** False if the browser refused to keep the last change. */
  isKept = true;

  constructor(storage = safeStorage()) {
    this.#storage = storage;
    this.#load();
  }

  /** Every page, with the one that was changed last first. */
  get pages() {
    return this.#pages.map(copyOf);
  }

  /** The page that was open last, or null. */
  get last() {
    const id = this.#read(OPEN);
    return copyOf(this.#pages.find((page) => page.id === id) ?? this.#pages[0] ?? null);
  }

  /** Keep a page, or a new version of it. Gives it an id if it has none. */
  keep(page) {
    page.id ??= newId();
    this.#load(); // it may be open in another tab, too
    this.#pages = [copyOf(page), ...this.#pages.filter(({ id }) => id !== page.id)];
    this.#save();
    this.#write(OPEN, page.id);
  }

  remove(id) {
    this.#load();
    this.#pages = this.#pages.filter((page) => page.id !== id);
    this.#save();
  }

  #load() {
    let saved = null;
    try {
      saved = JSON.parse(this.#read(KEY));
    } catch {
      // Nothing that can be read.
    }
    if (!Array.isArray(saved)) return;
    this.#pages = saved.flatMap((raw) => {
      try {
        const page = readPage(raw);
        return page.id ? [page] : [];
      } catch {
        return [];
      }
    });
  }

  #save() {
    this.isKept = this.#write(KEY, JSON.stringify(this.#pages));
  }

  #read(key) {
    try {
      return this.#storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  #write(key, text) {
    try {
      this.#storage.setItem(key, text);
      return true;
    } catch {
      return false; // private windows can refuse, or it is full
    }
  }
}

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
