import { brushOf, erasedFrom } from '../src/ink/cut.js';
import { resample } from '../src/ink/geometry.js';
import { brushesOf, dip, INKS, METRES_PER_UNIT } from '../src/ink/inks.js';
import { Terrain } from '../src/core/terrain.js';
import { placePart, toPoints } from '../src/replay/shapes.js';
import { foundIn, mixesOf, wentThrough } from '../src/core/easter/dye.js';
import { appleIndexes, basketsOf, isDelivered } from '../src/core/goal.js';
import { capacityOf, inkUsed, shareLeft } from '../src/scores/rules.js';

const CENTRE = 0.8; // metres from the player's feet to the middle of their body
const NEAR = 1.5; // metres from the start that still count as there
const AT_DOOR = 2; // the same for the exit. Whoever drops in from above is drawn a little behind.
const FASTEST = 1; // metres per frame. Falling or being launched is well below this.
const UNSURE = 0.08; // metres that a drawing may have been from where a replay puts it
const SLACK = 1.05; // replays round points, which can make a line seem a little longer

/** Whether a run was made on this exact version of a level. Replays leave out the level's words. */
export function isOn(run, { name, hint, ...level }) {
  return JSON.stringify(run.level) === JSON.stringify(level);
}

/**
 * Work out what a decoded replay (see src/replay/format.js) is worth on a level: {used, seconds}.
 * Throws if it can't be a real run. This can't prove that a run is real, as that would take
 * playing it again, but a fake one has to look like a run that others can watch.
 */
export function checkRun(run, level) {
  checkInk(run, level);
  const used = Math.min(capacityOf(level) * 1000, inkUsed(run));
  // Playback shows this number.
  demand(Math.abs(run.share - shareLeft(used, level)) < 0.01, 'share');
  checkPath(run, level);
  checkApples(run, level);
  checkEggs(run, level);
  demand(Number.isInteger(run.ticks) && run.ticks >= run.frames && run.ticks < 86_400 * 60, 'length');
  // Frames leave out long waits, and time slows down or stops while the player
  // draws and plans, so the clock can only be longer than what they show.
  demand(run.clock >= run.exit - firstAct(run) && run.clock < 86_400 * 60, 'clock');
  return { used, seconds: run.clock / 60 };
}

function checkInk(run, level) {
  const { lines, pours, paints = [] } = run;
  const brushes = brushesOf(level);
  const spent = Object.fromEntries(Object.keys(level.ink).map((id) => [id, 0]));
  for (const stroke of [...lines, ...pours]) {
    demand(Object.hasOwn(spent, stroke.ink) && brushes.includes(stroke.brush), 'ink');
    demand(Number.isInteger(stroke.spent) && stroke.spent >= 0, 'spent');
    spent[stroke.ink] += stroke.spent;
  }
  const glued = []; // the places that have glue
  for (const { ink, points, width, spent: units, over } of paints) {
    demand(Object.hasOwn(spent, ink) && INKS[ink].tool, 'paint');
    demand(Number.isInteger(units) && units >= 0, 'spent');
    spent[ink] += units;
    if (!INKS[ink].dab) continue;
    const path = toPoints(points);
    const isGlued = (p) => glued.some((q) => gap(p, q) < width / 100);
    // More glue on top of glue can be any amount. A patch that goes on from another needs no new dab.
    demand(!over || path.every(isGlued), 'more glue where there is none');
    if (over) continue;
    const dab = isGlued(path[0]) ? 0 : INKS[ink].dab;
    glued.push(...path, ...(path.length > 1 ? resample(path, 0.1) : []));
    const least = (dab + (lengthOf(points) * INKS[ink].cost) / METRES_PER_UNIT) * 1000;
    demand(least <= units * SLACK + 20, `a patch that takes ${least} for ${units}`);
  }
  for (const { ink } of [...lines, ...pours]) demand(!INKS[ink].tool, 'a line of an ink that is brushed on');
  for (const { ink, brush, points, spent } of lines) {
    demand(!INKS[ink].fillOnly, 'a line of an ink that only fills');
    const cost = dip(ink, brush).cost;
    const least = ((lengthOf(points) * cost) / METRES_PER_UNIT) * 1000;
    demand(least <= spent * SLACK + 20, `a line that takes ${least} for ${spent}`);
  }
  checkErased(run, level);
  // Each stroke is rounded, so using up all of the ink can come out a little over.
  const spare = lines.length + pours.length + paints.length;
  for (const [id, sum] of Object.entries(spent)) demand(sum <= level.ink[id] * 1000 + spare, 'too much ink');
}

/** Correction fluid is paid for by the ground and ink that it erases, so erase the same again. */
function checkErased(run, level) {
  const { paints = [] } = run;
  const { width, cost } = INKS.whiteout;
  const strokes = paints.filter(({ ink }) => ink === 'whiteout');
  if (!strokes.length) return;
  const terrain = new Terrain(level);
  // Time can stand still between strokes. Then the replay only has the drawings from before them all.
  const together = new Map();
  for (const { at, points: flat, width: brush, spent } of strokes) {
    demand(brush === Math.round(width * 100), 'a wider brush');
    const points = toPoints(flat);
    const least = terrain.sizeUnder(points, width) * cost * 1000;
    demand(least <= spent * SLACK + 20, `a hole that takes ${least} for ${spent}`);
    terrain.erase(points, width);
    const sum = together.get(at) ?? { paths: [], least: 0, spent: 0 };
    sum.paths.push(points);
    sum.least += least;
    sum.spent += spent;
    together.set(at, sum);
  }
  for (const [at, { paths, least, spent }] of together) {
    const total = least + inkUnder(run, at, brushOf(paths, width - 2 * UNSURE)) * cost * 1000;
    demand(total <= spent * SLACK + 20 * paths.length, `a cut that takes ${total} for ${spent}`);
  }
}

/** Square metres of the drawings on a frame that are under a brush. Ropes are left out: they hardly count, and are saved less exactly. */
function inkUnder({ bodies, pours }, at, brush) {
  let sum = 0;
  bodies.forEach((body, i) => {
    if (at < body.from || at >= body.to) return;
    body.parts.forEach((part, k) => {
      const poured = pours.some((pour) => pour.body === i && pour.part === k && pour.at < at && !INKS[pour.ink].lift);
      const solid = part.closed && (poured || (part.full > 0 && !INKS[part.fill]?.lift));
      const points = placePart(body, k, at, (line) => resample(line, 0.12));
      sum += erasedFrom({ points, closed: part.closed, width: part.width / 100, solid }, brush);
    });
  });
  return sum;
}

/** The frame by which the player has surely begun: they have moved or used ink. */
function firstAct({ player, lines, pours, paints = [] }) {
  const moved = player.x.findIndex((x) => Math.abs(x - player.x[0]) > 2);
  return Math.min(moved < 0 ? Infinity : moved, ...[...lines, ...pours, ...paints].map(({ at }) => at)) + 1;
}

function checkPath({ frames, exit, player }, level) {
  demand(Number.isInteger(frames) && frames > 0 && player.x.length === frames && player.y.length === frames, 'frames');
  demand(Number.isInteger(exit) && exit > 0 && exit < frames, 'exit');
  const at = (i) => ({ x: player.x[i] / 100, y: player.y[i] / 100 });
  const door = { x: level.exit.x, y: level.exit.y + CENTRE };
  demand(gap(at(0), level.spawn) < NEAR, 'start');
  demand(gap(at(exit), door) < AT_DOOR, 'end');
  const starts = [level.spawn, ...(level.bookmarks ?? []).map(({ x, y }) => ({ x, y: y + CENTRE }))];
  for (let i = 1; i <= exit; i++) {
    if (gap(at(i - 1), at(i)) < FASTEST || wentThrough(level.burrows ?? [], at(i - 1), at(i))) continue;
    // Getting hurt puts the player back at the start, or at a bookmark that they have been to.
    demand(starts.some((start) => gap(at(i), start) < NEAR && (start === level.spawn || player.x.slice(0, i).some((_, k) => gap(at(k), start) < 2 * NEAR))), 'a jump through space');
  }
}

/** The exit stays locked until the apples are in their baskets. */
function checkApples({ exit, movers }, level) {
  const baskets = basketsOf(level);
  if (!baskets.length) return;
  // Replays round places to centimetres.
  const roomy = baskets.map(({ x, y, w, h, dye }) => ({ dye, x, y: y - 0.02, w: w + 0.04, h: h + 0.04 }));
  const apples = appleIndexes(level).map((i, k) => ({ x: movers[i]?.x[exit] / 100, y: movers[i]?.y[exit] / 100, to: level.apples[k].to, mix: mixOnto(level, movers[i], level.apples[k], exit) }));
  demand(isDelivered(roomy, apples), 'an apple that is not in the basket');
}

/** The dye on an egg on a frame. */
function mixOnto({ vats = [] }, track, home, frame) {
  return vats.length && track ? mixesOf(vats, home, track).findLast(([at]) => at <= frame)[1] : 0;
}

/** The exit stays locked until the player has found every hidden egg. */
function checkEggs({ exit, player, movers }, level) {
  const { eggs = [], boulders = [], blocks = [], crates = [] } = level;
  const first = blocks.length + crates.length;
  const giants = movers.slice(first, first + boulders.length);
  for (const egg of eggs) {
    const frame = foundIn(egg, player, giants);
    demand(frame >= 0 && frame <= exit, 'an egg that was not found');
  }
}

/** Length in metres of [x, y, x, y...] in centimetres. */
function lengthOf(points) {
  let sum = 0;
  for (let i = 2; i < points.length; i += 2) sum += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
  demand(points.length % 2 === 0 && Number.isFinite(sum), 'points');
  return sum / 100;
}

// Written so that NaN is never near anything.
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function demand(ok, what) {
  if (!ok) throw new Error(what);
}
