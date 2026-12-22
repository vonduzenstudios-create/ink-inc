import { BRUSHES, brushesOf, INKS } from '../ink/inks.js';

/** What the game and the score server have to agree on. Has no DOM or three.js, so both can use it. */

export const BOARD_SIZE = 100;
export const NAME_LENGTH = 16;
/** About 4 minutes of activity. The free server has 10 ms to read a replay, and longer ones take more. */
export const MAX_REPLAY = 64 * 1024;

/** Parts of a level that don't change what a run on it is worth. */
const COSMETIC = new Set(['id', 'name', 'hint', 'clouds', 'color', 'ink', 'bounds']);

/**
 * The board that runs on a level go on. Moving anything in the level, or changing what ink
 * costs, starts a new board, because old runs can't be compared any more. Changing how much
 * ink the level gives does not: runs are ranked by ink used, so they keep their places.
 */
export function boardOf(level) {
  const costs = Object.keys(level.ink).sort().map((id) => [id, INKS[id].cost, INKS[id].fillCost]);
  const brushes = brushesOf(level).map((id) => [id, BRUSHES[id].cost]);
  const layout = JSON.stringify([level, costs, brushes], (key, value) => {
    if (COSMETIC.has(key)) return undefined;
    // Level data is partly worked out, so ignore rounding errors.
    return typeof value === 'number' ? Math.round(value * 1000) / 1000 : value;
  });
  return `${level.id}.${hash(layout)}`;
}

export const capacityOf = (level) => Object.values(level.ink).reduce((a, b) => a + b, 0);

/** Share of a level's ink that is left after using this many thousandths of a unit. */
export const shareLeft = (used, level) => 1 - used / 1000 / capacityOf(level);

/** A name with tidy spaces, or null if it can't be used. Rude words are left to the server. */
export function tidyName(text) {
  if (typeof text !== 'string') return null;
  const name = text.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (name.length > NAME_LENGTH) return null;
  return /^[\p{Script=Latin}\p{Nd} ._'!?-]+$/u.test(name) && /[\p{L}\p{Nd}]/u.test(name) ? name : null;
}

/** FNV-1a. It only has to tell layouts apart, not keep secrets. */
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
