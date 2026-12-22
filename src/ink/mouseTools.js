import { INKS } from './inks.js';

const KEY = 'ink-inc.mouse';

/** Each mouse button starts with the first of these that the other one doesn't hold. */
const USUAL = { left: ['black', 'eraser'], right: ['eraser', 'black'] };

/**
 * Every tool that a level has, in the order of their number keys. The ones that every level has come
 * first, so that they always have the same number.
 * @param ink the level's reserves
 */
export function toolsOf(ink) {
  const ids = Object.keys(ink);
  const isPen = (id) => !INKS[id].tool && !INKS[id].fillOnly;
  return [...ids.filter(isPen), 'pencil', 'eraser', 'bucket', ...ids.filter((id) => !isPen(id))];
}

/**
 * Which tool each mouse button holds. The choice is kept in the browser. A level without a chosen
 * tool puts a usual one in its place, and the choice is back in the next level that has it.
 */
export class MouseTools {
  #tools;
  #storage;
  #chosen;

  constructor(tools, storage = safeStorage()) {
    this.#tools = tools;
    this.#storage = storage;
    try {
      this.#chosen = JSON.parse(storage?.getItem(KEY)) ?? {};
    } catch {
      this.#chosen = {};
    }
  }

  /** True once the player has ever picked a tool. */
  get isChosen() {
    return Boolean(this.#chosen.left || this.#chosen.right);
  }

  /** The tools as { left, right }. They are never the same. */
  get held() {
    const has = (id) => this.#tools.includes(id);
    const held = { left: has(this.#chosen.left) ? this.#chosen.left : null, right: has(this.#chosen.right) ? this.#chosen.right : null };
    held.left ??= USUAL.left.find((id) => id !== held.right);
    if (!held.right || held.right === held.left) held.right = USUAL.right.find((id) => id !== held.left);
    return held;
  }

  /** Put a tool on a button. If the other button held it, the two swap. */
  pick(id, button) {
    if (!this.#tools.includes(id)) return;
    const other = button === 'left' ? 'right' : 'left';
    const before = this.held;
    this.#chosen = { ...this.#chosen, [button]: id };
    if (before[other] === id) this.#chosen[other] = before[button];
    try {
      this.#storage?.setItem(KEY, JSON.stringify(this.#chosen));
    } catch {
      // Private windows can refuse to store anything. The choice still counts in this level.
    }
  }
}

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
