import { toWorld } from '../ink/axle.js';
import { isSolid } from '../ink/cut.js';
import { dist } from '../ink/geometry.js';
import { random } from './paperFire.js';

/*
 * Drawings, ropes and crates that burn. Each has spots along its outline that heat up, catch fire,
 * burn for a while and are gone. Fire goes from spot to spot, along a line as well as over to
 * anything close by. It climbs quickly and goes down slowly.
 */

const SPOT_GAP = 0.24; // metres between spots
const REACH = 0.5; // metres that a burning spot heats things beside it,
const RISES = 0.45; // and more than twice as far above it, because flames stand upward
const SPREADS = 4; // how quickly it does
const BY_WIND = 0.06; // how much more for each metre per second of wind behind it
const LASTS = 3.2; // seconds that a pen line burns until it is gone. Thicker lines last longer
const PEN_WIDTH = 0.18;
const CRATE_LASTS = 6;
const CRATE_LEFT = 0.35; // a crate falls to ash once less than this share of it is left
const DEEPER = 0.45; // how long each next layer of a filled shape burns, compared to a line
const CUT_WAIT = 0.25; // seconds between two times that something is taken off, so that it happens in bigger bits
const LINE_BITE = 0.3; // how wide a burned spot is
const SOLID_BITE = 0.5;
const DAMP = 5; // seconds in a fire until something that was wet can burn
const DRIES = 0.25; // how fast it dries by itself, compared to that
const KEEPS = 0.18; // metres from a spot before to the same one after its drawing was put together anew
const FUSE = 0.9; // metres from where a rope burned through to its new end, which burns on
const KEEPS_SOLID = 0.42; // the same from what was just burned off a filled shape to its new edge

export class Kindling {
  /** Every spot: { owner, kind, part, along, x, y, heat, age, wet, ... }. age is the seconds it burns, or -1. */
  spots = [];
  #owners = new Map(); // the spots of each drawing, rope and crate
  #sinceCut = 0;
  #n = 0;

  /**
   * @param burnAway takes ink off the page along some paths, as wide as given
   * @param onCatch, onDouse hear where a thing catches fire, and where a spot is put out
   * @param burnUp makes a crate disappear
   */
  constructor({ getStrokes, getCords, crates, burnAway, burnUp, onCatch = () => {}, onDouse = () => {} }) {
    Object.assign(this, { getStrokes, getCords, crates, burnAway, burnUp, onCatch, onDouse });
  }

  get isBurning() {
    return this.spots.some(({ age }) => age >= 0);
  }

  /** Nothing burns any more, and nothing is damp. */
  reset() {
    this.#owners.clear();
    this.spots = [];
  }

  /**
   * One step. The surroundings are:
   *   heatAt(x, y)   how quickly something else burns things there, in shares a second
   *   isWet(x, y)    true if there is water
   *   windAt(x, y)   how the air moves
   */
  update(dt, { heatAt, isWet, windAt }) {
    this.#place();
    const lit = this.spots.filter(({ age }) => age >= 0);
    for (const spot of this.spots) {
      if (spot.wet > 0) spot.wet -= dt * DRIES;
      if (spot.age >= 0) continue;
      const rate = heatAt(spot.x, spot.y) + this.#heatFrom(lit, spot, windAt);
      if (rate) this.#heat(spot, rate * dt, isWet);
      else if (spot.heat > 0) spot.heat = Math.max(0, spot.heat - dt * 0.3);
    }
    for (const spot of lit) {
      spot.age += dt;
      if (isWet(spot.x, spot.y)) this.#douse(spot);
    }
    this.#sinceCut += dt;
    if (this.#sinceCut > CUT_WAIT) this.#takeOff();
  }

  /** How many seconds something has burned, or -1. */
  ageOf(owner) {
    return (this.#owners.get(owner) ?? []).reduce((most, { age }) => Math.max(most, age), -1);
  }

  /** Everything dry this close to a place catches fire at once. */
  ignite(at, reach) {
    for (const spot of this.spots) {
      if (spot.age >= 0 || spot.wet > 0 || spot.owner.gone || dist(spot, at) > reach) continue;
      if (this.ageOf(spot.owner) < 0) this.onCatch(spot);
      Object.assign(spot, { age: 0, heat: 1 });
    }
  }

  #heatFrom(lit, spot, windAt) {
    let sum = 0;
    for (const from of lit) {
      const dx = spot.x - from.x;
      if (dx > REACH || dx < -REACH) continue;
      const dy = spot.y - from.y;
      if (dy < -REACH || dy > REACH / RISES) continue;
      const d = Math.hypot(dx, dy > 0 ? dy * RISES : dy);
      if (d >= REACH) continue;
      const far = Math.hypot(dx, dy) || 1;
      const wind = windAt(from.x, from.y);
      const share = 0.5 + (dy > 0 ? 0.8 : 0.3) * (dy / far) + ((wind.x * dx + wind.y * dy) / far) * BY_WIND;
      if (share > 0) sum += (1 - d / REACH) * share;
    }
    return sum * SPREADS;
  }

  #heat(spot, heat, isWet) {
    if (isWet(spot.x, spot.y)) spot.wet = DAMP;
    if (spot.wet > 0) {
      spot.heat = 0;
      spot.wet -= heat * 0.5;
      return;
    }
    spot.heat += heat / spot.slow;
    if (spot.heat < 1) return;
    if (!this.#owners.get(spot.owner)?.some(({ age }) => age >= 0)) this.onCatch(spot);
    spot.age = 0;
  }

  #douse(spot) {
    Object.assign(spot, { age: -1, heat: 0, wet: DAMP });
    this.onDouse(spot);
  }

  /** Find the spots of everything there is now, and where they are. */
  #place() {
    const now = new Map();
    const lost = [...this.#owners].filter(([owner]) => !this.#isThere(owner)).flatMap(([, spots]) => spots);
    const add = (owner, make) => now.set(owner, this.#owners.get(owner) ?? this.#inherit(make(), lost));
    for (const stroke of this.getStrokes()) add(stroke, () => stroke.parts.flatMap((part, i) => this.#spotsOf(stroke, part, i)));
    for (const cord of this.getCords()) add(cord, () => cord.points.map((_, k, all) => this.#spot({ owner: cord, kind: 'cord', part: 0, k, along: k / (all.length - 1), lasts: LASTS * (cord.ink.width / PEN_WIDTH) })));
    this.crates.forEach((crate) => {
      if (!crate.gone) add(crate, () => edgeOf(crate.outline).map(({ x, y, along }) => this.#spot({ owner: crate, kind: 'mover', part: 0, at: { x, y }, along, lasts: CRATE_LASTS })));
    });
    this.#owners = now;
    this.spots = [...now.values()].flat();
    for (const [owner, spots] of now) placeAll(owner, spots);
  }

  #isThere(owner) {
    return this.getStrokes().includes(owner) || this.getCords().includes(owner) || (this.crates.includes(owner) && !owner.gone);
  }

  #spotsOf(stroke, part, i) {
    const { points, closed } = part;
    const solid = isSolid(part);
    const count = closed ? points.length : points.length - 1;
    // The first and last points of what is left of a line can be closer together than the others, so go by the real length.
    const far = [0]; // how far along each point is
    for (let k = 1; k <= count; k++) far.push(far[k - 1] + dist(points[k - 1], points[k % points.length]));
    const steps = Math.min(count, Math.max(1, Math.round(far[count] / SPOT_GAP)));
    let k = 0;
    return Array.from({ length: closed ? steps : steps + 1 }, (_, n) => {
      const goal = (n / steps) * far[count];
      while (k < count && Math.abs(far[k + 1] - goal) <= Math.abs(far[k] - goal)) k++;
      return this.#spot({ owner: stroke, kind: 'body', part: i, k, along: k / count, solid, lasts: LASTS * (part.ink.width / PEN_WIDTH) });
    });
  }

  #spot(spot) {
    return { ...spot, heat: 0, age: -1, wet: 0, slow: 0.75 + 0.5 * random(this.#n++), isAsh: false };
  }

  /** A drawing that was cut, snapped or joined to another goes on burning where it did. */
  #inherit(spots, lost) {
    if (!lost.length || !spots.length) return spots;
    placeAll(spots[0].owner, spots);
    for (const spot of spots) {
      const reach = spot.solid ? KEEPS_SOLID : KEEPS;
      let best = null;
      let least = reach;
      let hottest = 0;
      for (const old of lost) {
        const d = dist(old, spot);
        if (d < least) [least, best] = [d, old];
        if (d < reach && !old.isAsh) hottest = Math.max(hottest, old.age >= 0 ? 1 : old.heat);
      }
      if (!best) continue;
      if (best.isAsh) {
        // The fire has reached the next layer of ink.
        if (spot.solid) Object.assign(spot, { heat: 1, age: 0, lasts: spot.lasts * DEEPER });
        else spot.heat = 0.6;
      } else Object.assign(spot, { heat: best.heat, age: best.age, wet: best.wet, slow: best.slow, lasts: Math.min(spot.lasts, best.lasts) });
      // The spots of a line move a little whenever a bit of it is gone. The fire must not lose ground by that, or it dies out on the way.
      if (!spot.solid && spot.age < 0 && !(spot.wet > 0)) spot.heat = Math.max(spot.heat, hottest);
    }
    // A fuse must not go out by itself, also where it hangs down, or where another one burns through it.
    if (spots[0].kind === 'cord') {
      const burned = lost.filter(({ kind, isAsh, age }) => kind === 'cord' && (isAsh || age >= 0));
      for (const end of [spots[0], spots.at(-1)]) {
        if (end.age < 0 && end.wet <= 0 && burned.some((old) => dist(old, end) < FUSE)) Object.assign(end, { heat: 1, age: 0 });
      }
    }
    return spots;
  }

  /** Remove what has burned for long enough. */
  #takeOff() {
    const paths = { [LINE_BITE]: [], [SOLID_BITE]: [] };
    for (const [owner, spots] of this.#owners) {
      const done = (spot) => spot.age > spot.lasts;
      if (!spots.some(done)) continue;
      if (spots[0].kind === 'mover') {
        if (spots.filter((spot) => !done(spot)).length < spots.length * CRATE_LEFT) this.burnUp(owner);
        continue;
      }
      let last = null;
      for (const spot of spots) {
        if (!done(spot)) {
          last = null;
          continue;
        }
        spot.isAsh = true;
        const place = { x: spot.x, y: spot.y };
        if (last?.part === spot.part) last.path.push(place);
        else paths[spot.solid ? SOLID_BITE : LINE_BITE].push((last = { part: spot.part, path: [place] }).path);
      }
    }
    for (const [width, list] of Object.entries(paths)) {
      if (!list.length) continue;
      this.burnAway(list, Number(width));
      this.#sinceCut = 0;
    }
  }
}

function placeAll(owner, spots) {
  if (!spots.length) return;
  const { kind } = spots[0];
  if (kind === 'cord') {
    const { nodes } = owner.chain;
    for (const spot of spots) [spot.x, spot.y] = [nodes[spot.k].x, nodes[spot.k].y];
    return;
  }
  const { body, bend, parts } = owner;
  let part = -1;
  let points = null;
  for (const spot of spots) {
    if (kind === 'body' && spot.part !== part) {
      part = spot.part;
      points = bend?.pointsOf(parts[part]) ?? parts[part].points;
    }
    const { x, y } = toWorld(body, spot.at ?? points[spot.k % points.length]);
    [spot.x, spot.y] = [x, y];
  }
}

/** Places all around an outline, with how far around each is, from 0 to 1. */
export function edgeOf(outline) {
  const around = outline.reduce((sum, p, i) => sum + dist(p, outline[(i + 1) % outline.length]), 0);
  const count = Math.max(4, Math.round(around / SPOT_GAP));
  return Array.from({ length: count }, (_, i) => ({ ...pointAround(outline, i / count), along: i / count }));
}

/** The place this share of the way around an outline. */
export function pointAround(outline, along) {
  const sides = outline.map((p, i) => dist(p, outline[(i + 1) % outline.length]));
  let left = along * sides.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < sides.length - 1 && left > sides[i]) left -= sides[i++];
  const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
  const t = left / (sides[i] || 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
