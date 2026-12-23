import { BRUSHES, INKS } from './inks.js';

const KEY = 'ink-inc.mouse';

/** The tools that only work on sketches. Time stands still while one is in hand (see Drawing.isPlanning). */
export const isPlanner = (id) => id === 'pencil' || id === 'eraser';

/** Pens draw ink lines. Each is one of the BRUSHES, and they all draw with the same ink. */
export const isPen = (id) => id in BRUSHES;

/**
 * Every tool in the game, in the order they have in the toolbar. Its place here is a tool's number
 * key, so a tool has the same number in every level, and new ones go at the end.
 */
const ORDER = ['pen', 'marker', 'fineTip', 'bucket', 'pencil', 'eraser', 'helium', 'glue', 'whiteout', 'watercolor', 'fold'];

/** Tools that came once the numbers were used up have a letter. */
const LETTERS = { fold: 'C' };

/** The key of a tool: its number, of which the tenth is 0, or its letter. */
export const keyOf = (id) => LETTERS[id] ?? String((ORDER.indexOf(id) + 1) % 10);

/** Without a choice, a mouse button holds the first of these that the level has and the other one doesn't hold. */
const USUAL = { left: ['pen', 'marker', 'fineTip', 'bucket'], right: ['eraser', 'pen'] };

/**
 * Every tool that a level has, in the order of the toolbar.
 * @param ink the level's reserves
 * @param brushes the ids of its brushes
 */
export function toolsOf(ink, brushes) {
  const special = Object.keys(ink).filter((id) => INKS[id].tool || INKS[id].fillOnly);
  // Without a pen there is nothing to plan for or to fill with.
  const has = [...brushes, ...(brushes.length ? ['bucket', 'pencil', 'eraser'] : []), ...special];
  return ORDER.filter((id) => has.includes(id));
}

/**
 * The tools that a level goes without although the player has met them, to tell that they are left out.
 * @param levels the levels in the order they are played
 * @param index the place of the level in them
 */
export function leftOut(levels, index) {
  const has = ({ ink, brushes = Object.keys(BRUSHES) }) => toolsOf(ink, brushes);
  const met = new Set(levels.slice(0, index).flatMap(has));
  const here = has(levels[index]);
  return ORDER.filter((id) => met.has(id) && !here.includes(id));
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
    // The pen was called after its ink before each brush was a tool.
    for (const button of ['left', 'right']) if (this.#chosen[button] === 'black') this.#chosen[button] = 'pen';
    if (isPlanner(this.#chosen.left)) delete this.#chosen.left;
  }

  /** The tools as { left, right }. They are never the same. */
  get held() {
    return this.#heldOf(this.#chosen);
  }

  #heldOf(chosen) {
    const has = (id) => this.#tools.includes(id);
    const held = { left: has(chosen.left) ? chosen.left : null, right: has(chosen.right) ? chosen.right : null };
    held.left ??= this.#usual('left', held.right);
    if (!held.right || held.right === held.left) held.right = this.#usual('right', held.left);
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
    return { ...chosen, right: id, ...(held.left === id && { left: isPlanner(held.right) ? this.#usual('left', id) : held.right }) };
  }

  #usual(button, other) {
    // A level without pens has only tools that are brushed on, or perhaps just one.
    return USUAL[button].find((id) => id !== other && this.#tools.includes(id)) ?? this.#tools.find((id) => id !== other) ?? other;
  }

  #save() {
    try {
      this.#storage?.setItem(KEY, JSON.stringify(this.#before ?? this.#chosen));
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
