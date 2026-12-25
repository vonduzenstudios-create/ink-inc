import { BRUSHES, brushesOf, INKS } from '../ink/inks.js';

/** What the game and the score server have to agree on. Has no DOM or three.js, so both can use it. */

export const BOARD_SIZE = 100;
export const NAME_LENGTH = 16;
/** About 4 minutes of activity. The free server has 10 ms to read a replay, and longer ones take more. */
export const MAX_REPLAY = 64 * 1024;

/** Parts of a level that don't change what a run on it is worth. */
const COSMETIC = new Set(['id', 'name', 'hint', 'clouds', 'color', 'ink', 'par', 'time', 'bounds', 'holiday', 'theme', 'costume']);

/**
 * The board that runs on a level go on. Moving anything in the level, or changing what ink
 * costs, starts a new board, because old runs can't be compared any more. Changing how much
 * ink or time the level gives, or its par, does not: every run on the board is scored again.
 */
export function boardOf(level) {
  const costs = Object.keys(level.ink).sort().map((id) => [id, INKS[id].cost, INKS[id].dab ?? INKS[id].fillCost]);
  const brushes = brushesOf(level).map((id) => [id, BRUSHES[id].cost]);
  const layout = JSON.stringify([level, costs, brushes], (key, value) => {
    if (COSMETIC.has(key)) return undefined;
    // Superglue only matters where walls can be erased.
    if (key === 'superglue' && !level.ink.whiteout) return undefined;
    // Level data is partly worked out, so ignore rounding errors.
    return typeof value === 'number' ? Math.round(value * 1000) / 1000 : value;
  });
  return `${level.id}.${hash(layout)}`;
}

export const capacityOf = (level) => Object.values(level.ink).reduce((a, b) => a + b, 0);

/**
 * Units of ink at which a run gets no more points for ink. Levels give far more than this, so that
 * there is room to try things out, and a `par` keeps thrift worth as much as if they didn't.
 */
export const parOf = (level) => level.par ?? capacityOf(level);

/** Share of a level's ink that is left after using this many thousandths of a unit. All of it in a level that gives none. */
export const shareLeft = (used, level) => 1 - used / 1000 / (capacityOf(level) || 1);

/** The most points for ink and for time. Ink is worth twice as much, as it is the heart of the game. */
export const INK_POINTS = 1000;
export const TIME_POINTS = 500;
const TICKS = 60; // of the game's clock in a second

/**
 * What a run is worth: {ink, time, total} in points, from the share of the level's par and of its
 * time that is left. A run may use more ink than par or take longer than the level's time, but gets no
 * points for that part then.
 * @param used thousandths of a unit of ink
 * @param seconds on the game's clock, which runs on real time, also while the player draws or plans
 */
export function scoreOf({ used, seconds }, level) {
  // Whole numbers all the way, so that this and scoreSql never round differently.
  const par = Math.round(parOf(level) * 1000);
  const limit = level.time * TICKS;
  const ink = Math.floor((INK_POINTS * Math.max(0, par - used)) / par);
  const time = Math.floor((TIME_POINTS * Math.max(0, limit - Math.round(seconds * TICKS))) / limit);
  return { ink, time, total: ink + time };
}

/** The same total for a row of the server's table of runs, as SQL. */
export function scoreSql(row, level) {
  const par = Math.round(parOf(level) * 1000);
  const limit = level.time * TICKS;
  const ticks = `CAST(ROUND(${row}.seconds * ${TICKS}) AS INTEGER)`;
  return `(${INK_POINTS} * MAX(0, ${par} - ${row}.used) / ${par} + ${TIME_POINTS} * MAX(0, ${limit} - ${ticks}) / ${limit})`;
}

/** Thousandths of a unit of ink that a replay's lines, pours and paints took. */
export const inkUsed = ({ lines, pours, paints = [] }) => [...lines, ...pours, ...paints].reduce((sum, { spent }) => sum + spent, 0);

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
