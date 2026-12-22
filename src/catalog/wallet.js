import { cleanLook, itemOf } from '../looks/items.js';
import { toBytes, toText } from '../scores/bytes.js';

const KEY = 'ink-inc.wallet';
const COPY = 'INK1-'; // what a copy starts with
const MOST = 1e6;

/** Good boy points. A page pays for the best run on it, and only the difference for a better one. */
export const FIRST_FINISH = 50;
export const SCORE_PER_POINT = 10;
export const PRACTICE = 3; // at least, for every finished run

/** What a page has paid in all once its best score is this. */
export const worthOf = (score) => FIRST_FINISH + Math.floor(score / SCORE_PER_POINT);

/**
 * The player's good boy points, what they bought and what they wear, kept in the browser. Saved as
 *   paid   {level id: points it has paid so far}
 *   extra  points that don't belong to a page
 *   owned  {item id: what it cost}
 *   look   {slot: item id}
 * What is left to spend is worked out from those, so it can't get out of step with them.
 */
export class Wallet {
  #state;
  #storage;
  #tellChanged;

  constructor({ storage = safeStorage(), onChange = () => {} } = {}) {
    this.#storage = storage;
    this.#tellChanged = onChange;
    this.#state = tidy(this.#saved());
    // Another tab of the game bought or earned something.
    globalThis.addEventListener?.('storage', (e) => {
      if (e.key !== KEY && e.key !== null) return;
      this.#read();
      this.#tellChanged();
    });
  }

  get balance() {
    return balanceOf(this.#state);
  }

  /** Points earned in all, spent or not. */
  get earned() {
    return earnedOf(this.#state);
  }

  /** {slot: item id} */
  get look() {
    return cleanLook(this.#state.look);
  }

  owns(id) {
    return Object.hasOwn(this.#state.owned, id);
  }

  /** Pay for best runs from before there were points. bests is {level id: score}. */
  payBests(bests) {
    this.#change((state) => {
      for (const [id, score] of Object.entries(bests)) state.paid[id] = Math.max(state.paid[id] ?? 0, worthOf(score));
    });
  }

  /** Pay for a finished run. best is the best score on that level now. Returns the points it earned. */
  finish(id, best) {
    const before = this.earned;
    this.#change((state) => {
      const old = state.paid[id] ?? 0;
      state.paid[id] = Math.max(old, worthOf(best));
      state.extra += Math.max(0, PRACTICE - (state.paid[id] - old));
    });
    return this.earned - before;
  }

  /** Buy something and put it on. Returns false if there are too few points, or they have it already. */
  buy(id) {
    const { price, slot } = itemOf(id);
    let done = false;
    this.#change((state) => {
      if (Object.hasOwn(state.owned, id) || balanceOf(state) < price) return;
      state.owned[id] = price;
      state.look[slot] = id;
      done = true;
    });
    return done;
  }

  /** Put on something they own, or take it off if they wear it. */
  toggle(id) {
    const { slot } = itemOf(id);
    this.#change((state) => {
      if (state.look[slot] === id) delete state.look[slot];
      else if (Object.hasOwn(state.owned, id)) state.look[slot] = id;
    });
  }

  /** All of it as text to keep somewhere, with the best scores. */
  copy(bests) {
    return COPY + toText(new TextEncoder().encode(JSON.stringify({ ...this.#state, bests })));
  }

  /**
   * Add what is in a copy to what is here, so nothing is ever lost by it. Returns the best scores
   * that were in it. Throws if it isn't a copy.
   */
  restore(text) {
    const found = readCopy(text);
    const copied = tidy(found);
    this.#change((state) => {
      for (const [id, points] of Object.entries(copied.paid)) state.paid[id] = Math.max(state.paid[id] ?? 0, points);
      state.extra = Math.max(state.extra, copied.extra);
      state.owned = { ...copied.owned, ...state.owned };
      state.look = { ...copied.look, ...state.look };
      // The same points may have been spent on different things in two browsers. Let them keep both.
      state.extra += Math.max(0, -balanceOf(state));
    });
    return counts(found.bests);
  }

  /** Change what is saved now, not what this tab last saw. */
  #change(edit) {
    this.#read();
    edit(this.#state);
    try {
      this.#storage?.setItem(KEY, JSON.stringify(this.#state));
    } catch {
      // Private windows can refuse to store anything. It all lasts until the tab closes.
    }
    this.#tellChanged();
  }

  /** Keeps what this tab knows if nothing can be read. */
  #read() {
    const saved = this.#saved();
    if (saved) this.#state = tidy(saved);
  }

  #saved() {
    try {
      return JSON.parse(this.#storage?.getItem(KEY));
    } catch {
      return null;
    }
  }
}

const sum = (values) => Object.values(values).reduce((a, b) => a + b, 0);
const earnedOf = ({ paid, extra }) => sum(paid) + extra;
const balanceOf = (state) => earnedOf(state) - sum(state.owned);

/** Items and levels that this version doesn't know are kept: a newer one may. */
function tidy(saved) {
  const { paid, extra, owned, look } = saved ?? {};
  return { paid: counts(paid), extra: isCount(extra) ? extra : 0, owned: counts(owned), look: Object.fromEntries(Object.entries(look ?? {}).filter(([, id]) => typeof id === 'string')) };
}

const isCount = (n) => Number.isInteger(n) && n >= 0 && n <= MOST;
const counts = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, n]) => isCount(n)));

function readCopy(text) {
  try {
    const clean = text.replace(/\s/g, '');
    if (!clean.startsWith(COPY)) throw new Error();
    const found = JSON.parse(new TextDecoder().decode(toBytes(clean.slice(COPY.length))));
    if (typeof found?.paid !== 'object') throw new Error();
    return found;
  } catch {
    throw new Error('That isn’t a whole copy. It starts with INK1- and is one long line.');
  }
}

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
