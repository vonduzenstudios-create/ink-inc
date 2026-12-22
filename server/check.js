import { BLOT, brushesOf, dip, INKS, METRES_PER_UNIT } from '../src/ink/inks.js';
import { Terrain } from '../src/core/terrain.js';
import { capacityOf, inkUsed } from '../src/scores/rules.js';

const CENTRE = 0.8; // metres from the player's feet to the middle of their body
const NEAR = 1.5; // metres from the start or the exit that still count as there
const FASTEST = 1; // metres per frame. Falling or being launched is well below this.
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
  demand(Math.abs(run.share - 1 + used / 1000 / capacityOf(level)) < 0.01, 'share');
  checkPath(run, level);
  demand(Number.isInteger(run.ticks) && run.ticks >= run.frames && run.ticks < 86_400 * 60, 'length');
  // Frames leave out long waits, so the clock can only be longer than what they show.
  demand(run.clock >= run.exit - firstAct(run) && run.clock <= run.ticks, 'clock');
  return { used, seconds: run.clock / 60 };
}

function checkInk({ lines, pours, blots = [], paints = [] }, level) {
  const brushes = brushesOf(level);
  const spent = Object.fromEntries(Object.keys(level.ink).map((id) => [id, 0]));
  for (const stroke of [...lines, ...pours, ...blots]) {
    demand(Object.hasOwn(spent, stroke.ink) && brushes.includes(stroke.brush), 'ink');
    demand(Number.isInteger(stroke.spent) && stroke.spent >= 0, 'spent');
    spent[stroke.ink] += stroke.spent;
  }
  for (const { ink, points, spent: units } of paints) {
    demand(Object.hasOwn(spent, ink) && INKS[ink].tool, 'paint');
    demand(Number.isInteger(units) && units >= 0, 'spent');
    spent[ink] += units;
    if (!INKS[ink].dab) continue;
    const least = (INKS[ink].dab + (lengthOf(points) * INKS[ink].cost) / METRES_PER_UNIT) * 1000;
    demand(least <= units * SLACK + 20, `a patch that takes ${least} for ${units}`);
  }
  for (const { ink } of [...lines, ...pours, ...blots]) demand(!INKS[ink].tool, 'a line of an ink that is brushed on');
  for (const { ink, brush, points, spent } of lines) {
    demand(!INKS[ink].fillOnly, 'a line of an ink that only fills');
    const cost = dip(ink, brush).cost;
    const least = ((lengthOf(points) * cost) / METRES_PER_UNIT) * 1000;
    demand(least <= spent * SLACK + 20, `a line that takes ${least} for ${spent}`);
  }
  for (const { ink, brush, spent } of blots) {
    demand(dip(ink, brush).limp && spent >= BLOT.cost * 1000 - 1, 'a blot');
  }
  checkErased(paints, level);
  // Each stroke is rounded, so using up all of the ink can come out a little over.
  const spare = lines.length + pours.length + blots.length + paints.length;
  for (const [id, sum] of Object.entries(spent)) demand(sum <= level.ink[id] * 1000 + spare, 'too much ink');
}

/** Correction fluid is paid for by the ground that it erases, so erase the same ground again. */
function checkErased(paints, level) {
  const { width, cost } = INKS.whiteout;
  const strokes = paints.filter(({ ink }) => ink === 'whiteout');
  if (!strokes.length) return;
  const terrain = new Terrain(level);
  for (const { points: flat, width: brush, spent } of strokes) {
    demand(brush === Math.round(width * 100), 'a wider brush');
    const points = Array.from({ length: flat.length / 2 }, (_, i) => ({ x: flat[i * 2] / 100, y: flat[i * 2 + 1] / 100 }));
    const least = terrain.sizeUnder(points, width) * cost * 1000;
    demand(least <= spent * SLACK + 20, `a hole that takes ${least} for ${spent}`);
    terrain.erase(points, width);
  }
}

/** The frame by which the player has surely begun: they have moved or used ink. */
function firstAct({ player, lines, pours, blots = [], paints = [] }) {
  const moved = player.x.findIndex((x) => Math.abs(x - player.x[0]) > 2);
  return Math.min(moved < 0 ? Infinity : moved, ...[...lines, ...pours, ...blots, ...paints].map(({ at }) => at)) + 1;
}

function checkPath({ frames, exit, player }, level) {
  demand(Number.isInteger(frames) && frames > 0 && player.x.length === frames && player.y.length === frames, 'frames');
  demand(Number.isInteger(exit) && exit > 0 && exit < frames, 'exit');
  const at = (i) => ({ x: player.x[i] / 100, y: player.y[i] / 100 });
  const door = { x: level.exit.x, y: level.exit.y + CENTRE };
  demand(gap(at(0), level.spawn) < NEAR, 'start');
  demand(gap(at(exit), door) < NEAR, 'end');
  for (let i = 1; i <= exit; i++) {
    // Getting hurt puts the player back at the start.
    demand(gap(at(i - 1), at(i)) < FASTEST || gap(at(i), level.spawn) < NEAR, 'a jump through space');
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
