import { CHOCOLATE } from '../core/easter/chocolate.js';
import { emit } from '../core/events.js';
import { dist } from '../ink/geometry.js';
import { BODY } from '../player/tuning.js';
import { blast, deadlyFor, lightsFor, stageOf, thrust } from './blast.js';
import { Kindling } from './kindling.js';
import { EDGE, PaperFire } from './paperFire.js';

const HEARTH_HIGH = 1; // metres that the flames of a fire on the ground reach up
const HEARTH_HEAT = 1.8; // how quickly it burns things, in shares a second
const PAPER_HEAT = 2.6; // the same for burning paper
const DROWNS = 0.25; // seconds of water on it until a fire on the ground is out
const RELIGHTS = 1; // seconds beside something burning until it is lit again
const WICK = { side: 0.7, low: -0.5, high: 1.2, wait: 0.7 }; // how near to a lamp something has to burn, in metres, and for how long, so that it is lit
const MELTS = 0.9; // seconds in a fire until glue lets go
const GLUE_REACH = 0.35; // metres from glue to a burning line that melts it
const FULL = 0.3; // how much water there has to be at a place to put out a fire

const FLAME_HIGH = 0.5; // metres above something burning where its flames still hurt
const FLAME_WIDE = 0.12; // and to the side
const SINGED = { paper: 0.14, hearth: 0.12, drawing: 0.32 }; // seconds in a fire until the player burns
const COOLS = 0.7; // seconds until they have recovered from nearly that
const STILL = { x: 0, y: 0 };

/**
 * Fire in a level: `fires: [{ x, y, w }]` are fires on the ground that go on until water puts them
 * out, or with `out: true` ones that something burning has to light first. A `lamp` is what one looks like: 'candle' or 'pumpkin'. It doesn't hurt anyone, and with a `lock`
 * it opens gates while it burns (locks.js). `paper` is a part of the page that burns (see paperFire.js). What is drawn, and crates,
 * catch fire from both and from each other (kindling.js). It is drawn by fireArt.js.
 */
export class Fire {
  /** How badly the player is burned, from 0 to 1. */
  singe = 0;

  /** @param cannons those whose fuses can burn, see src/sea/cannon.js */
  constructor({ fires = [], paper = null }, { drawing, movers, getWeather, burnUp, cannons = [] }) {
    this.cannons = cannons;
    this.hearths = fires.map(({ x, y, w = 1, out = false, lamp, lock }) => ({ x, y, w, cold: out, out, change: 0, lamp, lock }));
    this.paper = paper ? new PaperFire(paper) : null;
    this.drawing = drawing;
    this.getWeather = getWeather;
    this.movers = movers;
    this.crackers = movers.filter(({ bang }) => bang);
    this.snowballs = movers.filter(({ snow }) => snow);
    this.chocolate = movers.filter(({ choco }) => choco);
    this.ships = movers.flatMap(({ ship }) => ship ?? []);
    this.burnUp = burnUp;
    this.kindling = new Kindling({
      getStrokes: () => drawing.strokes,
      getCords: () => drawing.cords.list,
      crates: movers.filter(({ burns }) => burns),
      burnAway: (paths, width) => drawing.eraseAlong(paths, width),
      burnUp: (crate) => {
        const { x, y } = crate.body.translation();
        burnUp(crate);
        emit('burnUp', { x, y });
      },
      onCatch: ({ owner, x, y }) => emit('sound', { name: owner.rocket ? 'rocket' : 'ignite', x, y }),
      onDouse: (at) => this.#hiss(at),
    });
    this.#soft = new WeakMap();
  }

  #bangs = []; // what went off since the player was last looked at
  #soft; // how much each patch of glue has melted, up to 1

  reset() {
    for (const hearth of this.hearths) Object.assign(hearth, { out: hearth.cold, change: 0, isSmothered: false });
    this.paper?.reset();
    this.kindling.reset();
    this.#soft = new WeakMap();
    this.singe = 0;
    this.#bangs = [];
  }

  /** The player starts over. A page that burns by itself begins again too, and what is left of the drawings stays. */
  startOver() {
    this.singe = 0;
    if (!this.paper || this.paper.wait === null) return;
    this.paper.reset();
    this.kindling.reset();
  }

  /** True while anything burns that can spread. */
  get isMoving() {
    return Boolean(this.paper?.isBurning) || this.kindling.isBurning;
  }

  /** Everything that burns, apart from the page: [{ x, y, size }]. */
  get flames() {
    return [
      ...this.hearths.filter(({ out }) => !out).flatMap(flamesOf),
      ...this.kindling.spots.filter(({ age }) => age >= 0).map(({ x, y, age, lasts }) => ({ x, y, size: sizeAt(age, lasts) })),
      ...this.cannons.filter(({ isLit }) => isLit).map(({ fuse }) => ({ ...fuse, size: 0.6 })),
    ];
  }

  /**
   * One step, after the physics. `hasBegun` is false until the player does something, and `feet` is how
   * high up they are.
   */
  update(dt, hasBegun, feet) {
    this.#soak();
    if (hasBegun) this.paper?.update(dt, feet);
    if (!this.hearths.length && !this.isMoving) return;
    const weather = this.getWeather();
    this.kindling.update(dt, {
      heatAt: (x, y) => this.#heatAt(x, y),
      isWet: (x, y) => this.#isWet(x, y),
      windAt: (x, y) => weather?.air?.at(x, y) ?? STILL,
    });
    for (const ball of this.snowballs) {
      const { x, y } = ball.body.translation();
      if ([[0, 0], [0, -0.7], [-0.7, -0.5], [0.7, -0.5]].some(([dx, dy]) => this.#heatAt(x + dx * ball.r, y + dy * ball.r))) ball.melt(dt);
    }
    const lit = this.kindling.spots.filter(({ age }) => age >= 0);
    for (const piece of this.chocolate) this.#soften(piece, lit, dt);
    if (this.paper) for (const { x, y } of lit) this.paper.warm(x, y, dt);
    for (const hearth of this.hearths) this.#tend(hearth, lit, dt);
    for (const ship of this.ships) ship.warm(lit);
    this.#melt(lit, dt);
    for (const cannon of this.cannons) cannon.warm(lit);
    for (const cracker of this.crackers) {
      if (cracker.gone) continue;
      const stage = stageOf(cracker, this.kindling.ageOf(cracker));
      if (stage === 'fly') thrust(cracker.body, dt);
      if (stage === 'bang') this.#goOff(cracker);
    }
  }

  /** Chocolate melts over a fire, and beside what burns. */
  #soften(piece, lit, dt) {
    if (piece.gone) return;
    const { x, y } = piece.body.translation();
    const [a, b] = [piece.outline[1].x, piece.r];
    const isHot = [-1, -0.5, 0, 0.5, 1].some((u) => this.#heatAt(x + u * (a + 0.1), y - b)) || lit.some((spot) => Math.abs(spot.x - x) < a + 0.4 && Math.abs(spot.y - y) < b + 0.4);
    if (!isHot || !piece.melt(dt)) return;
    this.burnUp(piece);
    // What ran down smothers the fire under it for good.
    for (const hearth of this.hearths) if (!hearth.out && Math.abs(hearth.x - x) < a + hearth.w / 2 && Math.abs(hearth.y - y) < 1) Object.assign(hearth, { out: true, change: 0, isSmothered: true });
    emit('splat', { x, y: y - b, size: 1.6, color: CHOCOLATE });
    emit('sound', { name: 'dissolve', x, y });
  }

  /** A firecracker or a rocket goes off. */
  #goOff(cracker) {
    const { body, bang, rocket } = cracker;
    const { x, y } = body.translation();
    this.burnUp(cracker);
    // Pieces that were cut out of the ground come later, so this looks at the movers of now.
    blast({ x, y }, bang, [...this.movers, ...this.drawing.strokes]);
    this.kindling.ignite({ x, y }, lightsFor(bang));
    this.paper?.ignite({ x, y }, lightsFor(bang));
    this.#bangs.push({ x, y, deadly: deadlyFor(bang) });
    emit('burnUp', { x, y, bang, rocket });
  }

  /** Water that lies or falls on the page wets it. */
  #soak() {
    const { paint } = this.getWeather() ?? {};
    if (!this.paper || !paint) return;
    for (let i = 0; i < paint.count; i++) {
      if (this.paper.soak(paint.x[i], paint.y[i])) this.#hiss({ x: paint.x[i], y: paint.y[i] });
    }
  }

  #isWet(x, y) {
    if (this.snowballs.some((ball) => ball.douses({ x, y }))) return true;
    const weather = this.getWeather();
    if (!weather) return false;
    return (weather.paint?.fullnessAt(x, y) ?? 0) > FULL || weather.isWet({ x, y });
  }

  #heatAt(x, y) {
    if (this.hearths.some((hearth) => !hearth.out && isOver(hearth, x, y))) return HEARTH_HEAT;
    return (this.paper?.depthAt(x, y) ?? -1) > 0 ? PAPER_HEAT : 0;
  }

  /** Put out a fire on the ground, or light it again. */
  #tend(hearth, lit, dt) {
    const { x, y, w, out, lamp, isSmothered } = hearth;
    if (isSmothered) return;
    const changes = out
      ? lit.some((spot) => (lamp
        ? Math.abs(spot.x - x) < w / 2 + WICK.side && spot.y > y + WICK.low && spot.y < y + WICK.high
        : Math.abs(spot.x - x) < w / 2 + 0.2 && Math.abs(spot.y - y - 0.2) < 0.5))
      : [-0.3, 0, 0.3].some((off) => this.#isWet(x + off * w, y + 0.15));
    hearth.change = changes ? hearth.change + dt : 0;
    if (hearth.change < (out ? (lamp ? WICK.wait : RELIGHTS) : DROWNS)) return;
    Object.assign(hearth, { out: !out, change: 0 });
    if (out) return;
    for (const { x: fx, y: fy } of flamesOf(hearth)) this.#hiss({ x: fx, y: fy });
  }

  /** Glue lets go in a fire. */
  #melt(lit, dt) {
    const { glue } = this.drawing;
    const gone = glue.patches.filter((patch) => {
      const inFire = patch.points.some((p) => this.#heatAt(p.x, p.y) || lit.some((spot) => dist(spot, p) < GLUE_REACH));
      const soft = Math.max(0, (this.#soft.get(patch) ?? 0) + (inFire ? dt : -dt) / MELTS);
      this.#soft.set(patch, soft);
      return soft >= 1;
    });
    if (gone.length) glue.melt(gone);
  }

  #hiss({ x, y }) {
    emit('douse', { x, y });
  }

  /**
   * Whether the player has been in a fire for too long: 0, or how bad it is. The page is the worst,
   * and they can get away with running through what burns on a line.
   * @param box the player's { x, y, halfWidth, halfHeight }
   */
  burnsPlayer({ x, y, halfWidth = BODY.halfWidth, halfHeight = BODY.halfHeight }, dt) {
    const [low, high] = [y - halfHeight, y + halfHeight];
    const isIn = (flame, up, wide) => Math.abs(flame.x - x) < halfWidth + wide && flame.y + up > low && flame.y < high;
    const isBlown = this.#bangs.some((bang) => Math.hypot(bang.x - x, bang.y - y) < bang.deadly);
    this.#bangs = [];
    if (isBlown) return true;
    let rate = 0;
    if (this.kindling.spots.some((spot) => spot.age > 0.15 && isIn(spot, FLAME_HIGH, FLAME_WIDE))) rate = 1 / SINGED.drawing;
    if (this.hearths.some((h) => !h.out && !h.lamp && isIn(h, HEARTH_HIGH * 0.7, h.w / 2 - 0.1))) rate = 1 / SINGED.hearth;
    if (this.paper && [low + 0.15, y, high - 0.15].some((at) => this.paper.depthAt(x, at) > EDGE * 0.35)) rate = 1 / SINGED.paper;
    this.singe = Math.max(0, this.singe + (rate || -1 / COOLS) * dt);
    return this.singe >= 1;
  }
}

const isOver = ({ x, y, w }, px, py) => Math.abs(px - x) < w / 2 && py > y - 0.1 && py < y + HEARTH_HIGH;

/** Whether a level has anything that Fire looks after. That is also what has burst, which is gone just like what burned. */
export const needsFire = ({ fires, paper, ...level }) => Boolean(fires || paper || THINGS.some((kind) => level[kind]?.some(({ smash }) => smash)));
const THINGS = ['blocks', 'crates', 'boulders', 'apples', 'balls'];

/** How high up the flame of a lantern or a candle is. */
const wickOf = (lamp, w) => (lamp === 'candle' ? 0.55 : Math.min(1, w * 0.96) + 0.05);

/** Where the flames of a fire on the ground come from. */
export function flamesOf({ x, y, w, lamp }) {
  // In a lantern the fire burns on the wick, so that its face can be seen.
  if (lamp) return [-1, 0, 1].map((t) => ({ x: x + t * 0.05, y: y + wickOf(lamp, w), size: 0.5 + 0.15 * (1 - t * t) }));
  const count = Math.max(3, Math.round(w / 0.16));
  return Array.from({ length: count }, (_, i) => {
    const t = (i / (count - 1)) * 2 - 1;
    return { x: x + t * w * 0.4, y: y + 0.4 + 0.12 * (1 - t * t), size: 0.7 + 0.5 * (1 - t * t) };
  });
}

/** A flame grows, and dies down at the end. */
export const sizeAt = (age, lasts) => Math.min(1, 0.35 + age * 1.6, 0.3 + Math.max(0, lasts - age));
