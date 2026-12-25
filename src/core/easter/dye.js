/*
 * What happens to eggs, worked out from where things were, so that the game, its replays and the score server
 * agree. It has no physics or artwork.
 */

/** Vats have the first three. Eggs that were in several of them mix those, and `water` washes everything off. */
const MIXES = { red: 1, yellow: 2, orange: 3, blue: 4, purple: 5, green: 6, brown: 7 };
export const VATS = ['red', 'yellow', 'blue', 'water'];
export const DYES = Object.keys(MIXES);

export const mixOf = (dye) => MIXES[dye] ?? 0;
export const dyeOf = (mix) => DYES.find((dye) => MIXES[dye] === mix) ?? null;

/** What the mix on an egg becomes at a place. A vat is a box { x, y, w, h, dye }, from its lower left corner. */
export function dipped(mix, vats, at) {
  for (const { x, y, w, h, dye } of vats) {
    if (at.x > x && at.x < x + w && at.y > y && at.y < y + h) return dye === 'water' ? 0 : mix | mixOf(dye);
  }
  return mix;
}

const SPRANG = 0.9; // metres in a frame that nothing moves by itself
const HOME = 0.3; // metres from its nest

/** Whether an egg broke between two frames, so that a fresh one lies in its nest. */
const isFresh = (home, from, to) => Math.hypot(to.x - from.x, to.y - from.y) > SPRANG && Math.hypot(to.x - home.x, to.y - home.y) < HOME;

/** How the mix on an egg changes in a replay: [[frame, mix], ...]. The track has whole centimetres. */
export function mixesOf(vats, home, { x, y }) {
  const changes = [[0, 0]];
  let last = { x: x[0] / 100, y: y[0] / 100 };
  for (let i = 0; i < x.length; i++) {
    const at = { x: x[i] / 100, y: y[i] / 100 };
    const before = changes.at(-1)[1];
    const mix = dipped(isFresh(home, last, at) ? 0 : before, vats, at);
    if (mix !== before) changes.push([i, mix]);
    last = at;
  }
  return changes;
}

/** Cracked giant eggs are kept down there, far below any page. */
export const GONE = -900;
export const isGone = (y) => y < GONE / 2;

/** When and where a giant egg cracked in a replay: { frame, x, y }, or null. */
export function crackIn({ x, y }) {
  const frame = y.findIndex((at) => isGone(at / 100));
  return frame > 0 ? { frame, x: x[frame - 1] / 100, y: y[frame - 1] / 100 } : null;
}

const REACH = { x: 0.85, y: 1.2 };

/** Whether the player, with their middle at a point, touches a hidden egg. */
export const finds = (player, egg) => Math.abs(player.x - egg.x) < REACH.x && Math.abs(player.y - egg.y) < REACH.y;

/** Where the hidden egg from a giant one comes to lie. It floats to `x` and `y` if it has them, so that the player can reach it. */
export const hatchedAt = (egg, crack) => ({ x: egg.x ?? crack.x, y: egg.y ?? crack.y });

/** The frame on which the player found a hidden egg in a replay, or -1. `giants` are the tracks of the level's boulders. */
export function foundIn(egg, player, giants) {
  const crack = egg.inside === undefined ? { frame: 0, ...egg } : giants[egg.inside] && crackIn(giants[egg.inside]);
  if (!crack) return -1;
  const at = hatchedAt(egg, crack);
  for (let i = crack.frame; i < player.x.length; i++) if (finds({ x: player.x[i] / 100, y: player.y[i] / 100 }, at)) return i;
  return -1;
}

/** Whether a step of the player in a replay goes through a pair of rabbit holes. */
export function wentThrough(burrows, from, to) {
  const near = (p, hole) => Math.abs(p.x - hole.x) < 2.2 && Math.abs(p.y - hole.y) < 2.6;
  return burrows.some(({ a, b }) => (near(from, a) && near(to, b)) || (near(from, b) && near(to, a)));
}
