import { INKS } from './inks.js';

const KEY = 'ink-inc.mouse';

/** The tools that only work on sketches. Time stands still while one is in hand (see Drawing.isPlanning). */
export const isPlanner = (id) => id === 'pencil' || id === 'eraser';

/** Without a choice, a mouse button holds the first of these that the other one doesn't hold. */
const USUAL = { left: ['black', 'bucket'], right: ['eraser', 'black'] };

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
 * tool puts a usual one in its place, and the choice is back in the next level that has it. No level
 * starts in plan mode, so what is kept is what the buttons held before that.
 */
export class MouseTools {
  #tools;
  #storage;
  #chosen;
  #before = null; // the choice before plan mode

  constructor(tools, storage = safeStorage()) {
    this.#tools = tools;
    this.#storage = storage;
    try {
      this.#chosen = JSON.parse(storage?.getItem(KEY)) ?? {};
    } catch {
      this.#chosen = {};
    }
    if (isPlanner(this.#chosen.left)) delete this.#chosen.left;
  }

  /** True once the player has ever picked a tool. */
  get isChosen() {
    return Boolean(this.#chosen.left || this.#chosen.right);
  }

  /** The tools as { left, right }. They are never the same. */
  get held() {
    return this.#heldOf(this.#chosen);
  }

  #heldOf(chosen) {
    const has = (id) => this.#tools.includes(id);
    const held = { left: has(chosen.left) ? chosen.left : null, right: has(chosen.right) ? chosen.right : null };
    held.left ??= usual('left', held.right);
    if (!held.right || held.right === held.left) held.right = usual('right', held.left);
    return held;
  }

  /** True while the left button holds a tool that only works on sketches. */
  get isPlanning() {
    return isPlanner(this.held.left);
  }

  /**
   * Put a tool on a button. If the other button held it, the two swap. Only a pick for the left button
   * starts plan mode, so if a swap would bring a pencil or eraser there, it gets a usual tool instead.
   */
  pick(id, button) {
    if (!this.#tools.includes(id)) return;
    const [was, wasPlanning] = [this.#chosen, this.isPlanning];
    this.#chosen = this.#with(this.#chosen, id, button);
    if (!this.isPlanning) this.#before = null;
    else if (!wasPlanning) this.#before = was;
    else if (button === 'right') this.#before = this.#with(this.#before, id, button);
    this.#save();
  }

  /** Give the buttons back what they held before plan mode. */
  stopPlanning() {
    if (!this.#before) return;
    this.#chosen = this.#before;
    this.#before = null;
  }

  #with(chosen, id, button) {
    const held = this.#heldOf(chosen);
    if (button === 'left') return { ...chosen, left: id, ...(held.right === id && { right: held.left }) };
    return { ...chosen, right: id, ...(held.left === id && { left: isPlanner(held.right) ? usual('left', id) : held.right }) };
  }

  #save() {
    try {
      this.#storage?.setItem(KEY, JSON.stringify(this.#before ?? this.#chosen));
    } catch {
      // Private windows can refuse to store anything. The choice still counts in this level.
    }
  }
}

const usual = (button, other) => USUAL[button].find((id) => id !== other);

function safeStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
