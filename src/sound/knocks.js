import { ANGLE, FRAME_RATE } from '../replay/format.js';

/*
 * Finds the moments when things hit something, from how their speed changes. That works the same in
 * the game and in a replay, which has no physics. A thing is
 *   { key, material, mass, size, frame }
 * - material is 'line', 'hollow' or 'filled' for drawings, or else what core/level.js says
 * - size is how far it reaches from its middle, in metres
 * - frame is true if it rides on wheels, so it doesn't touch the ground itself
 */

const GRAVITY = 20;
const LEAST = 0.9; // metres per second that a thing has to lose in one step to be heard
const SAVED_LEAST = 1.5; // the same in a replay, where places are rounded to whole centimetres
const SPAN = 3; // frames to each side over which speeds are measured there
const SPRANG = 90; // more than that was no hit: it came out of a rabbit hole, or lies in its nest again
const SETTLES = 0.14; // seconds in which a thing that knocked needs a harder knock to be heard again
const USUAL_MASS = 80; // kilograms of something that sounds as high and as loud as it was made

/** How a knock sounds: { gain, rate, bright }. speed is what was lost, in metres per second. */
export function knockSound({ mass, speed }) {
  const heavy = Math.max(1, mass) / USUAL_MASS;
  return {
    gain: Math.min(1.3, (Math.max(0, speed - 0.5) / 9) ** 1.1 * heavy ** 0.33),
    rate: Math.min(1.9, Math.max(0.55, heavy ** -0.2)),
    bright: Math.min(1, 0.35 + speed / 14),
  };
}

/** How it sounds that things roll and slide: how loud both are, and how high the rolling is. */
export function rubbing(movers) {
  const out = { roll: 0, rollRate: 1, scrape: 0, x: 0 };
  let most = 0;
  for (const { thing, vx, vy, spin, isHeld } of movers) {
    if (!isHeld || thing.frame || thing.material === 'plank') continue;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.35) continue;
    const heavy = Math.max(1, thing.mass) / USUAL_MASS;
    const turning = (Math.abs(spin) * thing.size) / speed;
    const loud = Math.min(1, speed / 9) * Math.min(1.6, heavy ** 0.4);
    if (turning > 0.45) {
      out.roll = Math.hypot(out.roll, loud);
      if (loud > most) out.rollRate = Math.min(1.7, Math.max(0.5, (0.55 + speed / 11) * heavy ** -0.12));
    } else if (turning < 0.2) out.scrape = Math.hypot(out.scrape, loud * 0.8);
    if (loud > most) [most, out.x] = [loud, thing.x];
  }
  return out;
}

/** True if something carries it: it doesn't speed up the way it would fall. */
const isHeld = (dvx, dvy, { x, y }, seconds) => (dvx * x + dvy * y) / (x * x + y * y) < seconds * 0.5;

/** Gravity on a page that is tipped by some radians, as in core/physics.js. */
export const gravityAt = (angle) => ({ x: GRAVITY * Math.sin(angle), y: -GRAVITY * Math.cos(angle) });

/** Watches the bodies of the physics world while it runs. */
export class LiveKnocks {
  #known = new Map();

  /**
   * Call it after each step with everything that moves: things that also have a `body`.
   * `gravity` is { x, y }, because it turns when the page is tipped. Where things fall different ways in different places, it is a Gravity.
   * Calls onKnock({ thing, x, y, speed }), and returns how everything moves, for `rubbing`.
   */
  watch(things, dt, pull, isAfloat, onKnock) {
    const known = this.#known;
    this.#known = new Map();
    const moving = [];
    for (const thing of things) {
      const { key, body, size } = thing;
      // A drawing that is held still while a line is drawn to it hasn't hit anything.
      if (!body.isDynamic()) continue;
      const { x: vx, y: vy } = body.linvel();
      const now = { vx, vy, spin: body.angvel(), last: 0 };
      this.#known.set(key, now);
      const before = known.get(key);
      if (!before) continue;
      now.last = before.last * Math.exp(-dt / SETTLES);
      const gravity = pull.at?.(body.translation()) ?? pull;
      const fall = Math.hypot(gravity.x, gravity.y) * dt;
      const [dx, dy] = [vx - before.vx - gravity.x * dt, vy - before.vy - gravity.y * dt];
      const speed = Math.hypot(dx, dy) + Math.abs(now.spin - before.spin) * size * 0.4;
      const afloat = isAfloat(body);
      const { x, y } = body.translation();
      if (speed > Math.max(LEAST + fall, now.last) && !(afloat && speed < 3)) {
        now.last = speed * 1.3;
        onKnock({ thing, x, y, speed: speed - fall });
      }
      if (body.isSleeping()) continue;
      thing.x = x;
      moving.push({ thing, vx, vy, spin: now.spin, isHeld: !afloat && isHeld(vx - before.vx, vy - before.vy, gravity, dt) });
    }
    return moving;
  }

  clear() {
    this.#known.clear();
  }
}

/** What a saved track of { x, y, angle } does around a frame. */
function motionAt({ x, y, angle }, i, span = SPAN) {
  const speed = (track, a, b, unit) => ((track[b] - track[a]) * unit * FRAME_RATE) / (b - a);
  const [a, b] = [i - span, i + span];
  const read = (from, to) => ({ vx: speed(x, from, to, 0.01), vy: speed(y, from, to, 0.01), spin: speed(angle, from, to, ANGLE) });
  return { before: read(a, i), after: read(i, b) };
}

/**
 * Every knock in a saved track that starts at frame `from`: [{ frame, thing, x, y, speed }].
 * tiltAt gives how far the page was tipped in each frame, in radians.
 */
export function savedKnocks(thing, track, from = 0, tiltAt = () => 0) {
  const found = [];
  const seconds = SPAN / FRAME_RATE;
  const count = track.x.length;
  const speeds = new Float32Array(count);
  for (let i = SPAN; i < count - SPAN; i++) {
    const { before, after } = motionAt(track, i);
    const { x, y } = gravityAt(tiltAt(from + i));
    speeds[i] = Math.hypot(after.vx - before.vx - x * seconds, after.vy - before.vy - y * seconds) - GRAVITY * seconds + Math.abs(after.spin - before.spin) * thing.size * 0.4;
    if (speeds[i] > SPRANG) speeds[i] = 0;
  }
  for (let i = SPAN; i < count - SPAN; i++) {
    if (speeds[i] < SAVED_LEAST) continue;
    // One knock spreads over the frames around it, so only its peak counts.
    let isPeak = true;
    for (let k = Math.max(0, i - SPAN); k <= Math.min(count - 1, i + SPAN); k++) if (speeds[k] > speeds[i] || (speeds[k] === speeds[i] && k < i)) isPeak = false;
    if (isPeak) found.push({ frame: from + i, thing, x: track.x[i] / 100, y: track.y[i] / 100, speed: speeds[i] });
  }
  return found;
}

/** How a saved thing moves at a frame, for `rubbing`, or null at the ends of its track. */
export function savedMotion(thing, track, i, tilt = 0) {
  if (i < SPAN || i >= track.x.length - SPAN) return null;
  const { before, after } = motionAt(track, i);
  thing.x = track.x[i] / 100;
  return { thing, vx: (before.vx + after.vx) / 2, vy: (before.vy + after.vy) / 2, spin: (before.spin + after.spin) / 2, isHeld: isHeld(after.vx - before.vx, after.vy - before.vy, gravityAt(tilt), SPAN / FRAME_RATE) };
}
