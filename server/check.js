import { BLOT, brushesOf, dip, INKS, METRES_PER_UNIT } from '../src/ink/inks.js';
import { capacityOf } from '../src/scores/rules.js';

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
  const used = inkUsed(run, level);
  // Playback shows this number.
  demand(Math.abs(run.share - 1 + used / 1000 / capacityOf(level)) < 0.01, 'share');
  checkPath(run, level);
  const seconds = run.ticks / 60;
  demand(Number.isFinite(seconds) && run.ticks >= run.frames && seconds < 86_400, 'length');
  return { used, seconds };
}

function inkUsed({ lines, pours, blots = [] }, level) {
  const brushes = brushesOf(level);
  const spent = Object.fromEntries(Object.keys(level.ink).map((id) => [id, 0]));
  for (const stroke of [...lines, ...pours, ...blots]) {
    demand(Object.hasOwn(spent, stroke.ink) && brushes.includes(stroke.brush), 'ink');
    demand(Number.isInteger(stroke.spent) && stroke.spent >= 0, 'spent');
    spent[stroke.ink] += stroke.spent;
  }
  for (const { ink, brush, points, spent } of lines) {
    demand(!INKS[ink].fillOnly, 'a line of an ink that only fills');
    const cost = dip(ink, brush).cost;
    const least = ((lengthOf(points) * cost) / METRES_PER_UNIT) * 1000;
    demand(least <= spent * SLACK + 20, `a line that takes ${least} for ${spent}`);
  }
  for (const { ink, brush, spent } of blots) {
    demand(dip(ink, brush).limp && spent >= BLOT.cost * 1000 - 1, 'a blot');
  }
  // Each stroke is rounded, so using up all of the ink can come out a little over.
  const spare = lines.length + pours.length + blots.length;
  for (const [id, sum] of Object.entries(spent)) demand(sum <= level.ink[id] * 1000 + spare, 'too much ink');
  return Math.min(capacityOf(level) * 1000, Object.values(spent).reduce((a, b) => a + b, 0));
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
