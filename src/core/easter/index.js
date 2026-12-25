import { Group, MathUtils } from 'three';
import { emit } from '../events.js';
import { basketsOf, isInBasket } from '../goal.js';
import { Burrow } from './burrow.js';
import { crackIn, dipped, dyeOf, finds, foundIn, hatchedAt, mixesOf } from './dye.js';
import { nestOf } from './egg.js';
import { DYE_COLORS, EGG_COLORS, eggArt, paintEgg } from './eggArt.js';
import { Flower } from './flower.js';
import { Rabbit } from './rabbit.js';
import { vatArt } from './vat.js';

const { clamp } = MathUtils;
const SMALL = 0.32; // half the width of a hidden egg
const FLOATS = 3; // metres a second
const FOLLOWS = 9; // how fast found eggs come along
const CHAIN = 0.62; // metres between them
const WRONG = { waits: 0.8, x: -3.2, y: 8.6 }; // a basket throws out an egg of another color after so many seconds, this fast
const DOOR = { y: 3.35, gap: 0.5 }; // where the exit counts them

/**
 * What the pages of the egg hunt have, and other pages can have too:
 *
 *   eggs: [{ x, y, color }]    hidden ones. The exit is locked until the player has touched each. With `inside: 0`
 *                              one is in the first of the level's boulders, a giant egg, and floats to `y` when that
 *                              cracks
 *   apples, boulders           with `egg: true` they are eggs, see egg.js
 *   vats: [{ x, y, w, h, dye }]   dye for eggs, see dye.js. A basket with a `dye` only takes eggs of that color
 *   burrows: [{ a, b, color }]    pairs of rabbit holes, see burrow.js
 *   flowers: [{ x, y, h, needs }] grow when they are watered, see flower.js
 *   rabbits: [{ path }]        run ahead and show the way, see rabbit.js
 *
 * Replays only save how things moved and where the player was. All the rest follows from that.
 */
export class Easter {
  scenery = new Group();

  /** @param apples, boulders what the level made of its lists of them */
  constructor(data, { apples, boulders }, kit) {
    const { eggs = [], vats = [], burrows = [], flowers = [], rabbits = [], thorns = [] } = data;
    this.thorns = thorns;
    this.picky = basketsOf(data).filter(({ dye }) => dye);
    this.physics = kit.physics;
    this.vats = vats;
    this.giants = boulders;
    this.loose = apples.filter(({ crack }) => crack);
    this.cracks = [...this.loose, ...boulders].filter(({ crack }) => crack < Infinity);
    this.burrows = burrows.map((spec, i) => new Burrow({ color: EGG_COLORS[i % EGG_COLORS.length], ...spec }));
    this.flowers = flowers.map((spec, i) => new Flower(spec, kit, i));
    this.rabbits = rabbits.map((spec) => new Rabbit(spec));
    this.hidden = eggs.map((spec, i) => {
      const color = spec.color ?? EGG_COLORS[i % EGG_COLORS.length];
      const art = eggArt(SMALL, { color, kind: i });
      return { ...spec, spec, i, color, art, isFound: false, out: spec.inside === undefined, home: { x: spec.x ?? 0, y: spec.y ?? 0 } };
    });
    this.counters = [];
    // One by one, since three.js complains about adding nothing at all.
    for (const art of [
      ...this.hidden.map((egg) => egg.art), ...vats.map(vatArt), ...this.burrows.flatMap(({ arts }) => arts), ...this.flowers.map(({ scenery }) => scenery),
      ...this.rabbits.map((rabbit) => rabbit.art), ...this.cracks.filter(({ giant }) => !giant).map(nestOf),
    ]) this.scenery.add(art);
    this.#hide();
  }

  /** What the level adds to its list of things that move. */
  get movers() {
    return this.flowers.map(({ body, outline, art }) => ({ body, outline, art, material: 'plank' }));
  }

  /** Whether every hidden egg was found. */
  get isDone() {
    return this.hidden.every(({ isFound }) => isFound);
  }

  /** Count the eggs over the exit at a place. */
  countAt({ x, y }) {
    this.counters = this.hidden.map((egg, i) => {
      const art = eggArt(0.17, { line: 0.07 });
      art.position.set(x + (i - (this.hidden.length - 1) / 2) * DOOR.gap, y + DOOR.y + 0.12 * (i % 2), 0.4);
      this.scenery.add(art);
      return { egg, art, shown: false };
    });
  }

  /** Call before each physics step. */
  brace(dt) {
    for (const egg of this.cracks) if (!egg.gone) egg.brace();
    for (const flower of this.flowers) flower.move(dt);
  }

  /**
   * Call after each physics step.
   * @param player the game's player while they are alive, or null
   * @param loose the bodies of everything else that can fall into a rabbit hole
   */
  settle(dt, player, loose) {
    const { gravity } = this.physics.world;
    for (const egg of this.cracks) if (!egg.gone && (egg.blow(gravity, dt) > egg.crack || this.#isPricked(egg))) this.#crack(egg);
    for (const egg of this.loose) {
      this.#dip(egg, egg.body.translation());
      this.#sort(egg, dt);
    }
    for (const burrow of this.burrows) {
      for (const body of loose()) {
        const shift = body.isDynamic() && body.isEnabled() && burrow.pass(body);
        if (shift) this.physics.shift(body, shift);
      }
      const shift = player && burrow.pass(player.body, true);
      if (shift) player.warp(shift);
    }
    if (player) this.#look(player.body.translation());
  }

  /** Thorns are too much for a raw egg, however gently it rolls into them. */
  #isPricked({ body, giant, r }) {
    const { x, y } = body.translation();
    return !giant && this.thorns.some(({ points, height = 1 }) => {
      const [left, right] = [points[0].x, points.at(-1).x];
      return x > Math.min(left, right) && x < Math.max(left, right) && Math.abs(y - points[0].y - height / 2) < height / 2 + r;
    });
  }

  #crack(egg) {
    const { x, y } = egg.body.translation();
    emit('crack', { x, y, size: egg.r });
    if (egg.giant) {
      egg.take();
      this.#hatch(this.giants.indexOf(egg), { x, y });
    } else {
      this.physics.place(egg.body, egg.home);
      this.#dye(egg, 0);
    }
  }

  /** The hidden egg in a giant one comes out. */
  #hatch(giant, crack) {
    for (const egg of this.hidden) {
      if (egg.inside !== giant) continue;
      const place = hatchedAt(egg.spec, crack);
      if (!egg.out) egg.art.position.set(place.x, crack.y, 0.8);
      Object.assign(egg, { ...place, out: true });
    }
  }

  #dip(egg, at) {
    const mix = dipped(egg.mix, this.vats, at);
    if (mix === egg.mix) return;
    this.#dye(egg, mix);
    emit('splash', { x: at.x, y: at.y, speed: 4, size: 0.5 });
  }

  /** A basket that wants another color throws an egg back out, or it would lie there for good. */
  #sort(egg, dt) {
    const at = { ...egg.body.translation(), mix: egg.mix };
    const isWrong = this.picky.some((basket) => isInBasket({ ...basket, dye: undefined }, at) && !isInBasket(basket, at));
    egg.waits = isWrong ? (egg.waits ?? 0) + dt : 0;
    if (egg.waits < WRONG.waits) return;
    egg.waits = 0;
    egg.body.setLinvel({ x: WRONG.x, y: WRONG.y }, true);
    emit('burrow', at);
  }

  #dye(egg, mix) {
    if (!this.vats.length) return;
    egg.mix = mix;
    const color = DYE_COLORS[dyeOf(mix)] ?? null;
    paintEgg(egg.art, egg.r, { color, kind: egg.kind });
  }

  #look(at) {
    for (const egg of this.hidden) {
      if (egg.isFound || !egg.out || !finds(at, egg)) continue;
      egg.isFound = true;
      emit('key', { x: egg.x, y: egg.y });
    }
  }

  /** Put out what is hidden again. */
  #hide() {
    for (const egg of this.hidden) {
      egg.isFound = false;
      egg.out = egg.inside === undefined;
      egg.art.visible = egg.out;
      egg.art.position.set(egg.home.x, egg.home.y, 0.8);
    }
  }

  reset() {
    for (const egg of this.cracks) egg.reset();
    for (const egg of this.loose) this.#dye(egg, 0);
    for (const thing of [...this.flowers, ...this.rabbits]) thing.reset();
    this.#hide();
  }

  /** Take what a replay shows on a frame. `movers` are the tracks of the level's apples and boulders. */
  replay(run, { apples, giants }, frame, jumped) {
    this.found ??= this.hidden.map((egg) => foundIn(egg, run.player, giants));
    this.cracked ??= giants.map(crackIn);
    this.mixes ??= this.loose.map((egg) => (this.vats.length ? mixesOf(this.vats, egg.home, apples[egg.kind]) : [[0, 0]]));
    this.cracked.forEach((crack, i) => crack && this.#hatch(i, crack));
    this.hidden.forEach((egg, i) => {
      const crack = egg.inside === undefined ? null : this.cracked[egg.inside];
      egg.out = egg.inside === undefined || (Boolean(crack) && crack.frame <= frame);
      const isFound = this.found[i] >= 0 && this.found[i] <= frame;
      if (isFound && !egg.isFound && !jumped) emit('key', { x: egg.x, y: egg.y });
      egg.isFound = isFound;
    });
    this.loose.forEach((egg, i) => {
      const mix = this.mixes[i].findLast(([at]) => at <= frame)?.[1] ?? 0;
      if (mix !== egg.mix) this.#dye(egg, mix);
    });
    if (!jumped) return;
    for (const rabbit of this.rabbits) {
      rabbit.reset();
      for (let i = 0; i <= frame; i += 6) rabbit.notice({ x: run.player.x[i] / 100, y: run.player.y[i] / 100 });
    }
  }

  /** Move the pictures. The player is { x, y, facing }. */
  render(dt, player) {
    for (const flower of this.flowers) flower.render();
    for (const rabbit of this.rabbits) rabbit.update(dt, player);
    this.time = (this.time ?? 0) + dt;
    let last = { x: player.x - 0.5 * (player.facing ?? 1), y: player.y + 0.5 };
    const share = 1 - Math.exp(-dt * FOLLOWS);
    for (const egg of this.hidden) {
      const { position, rotation } = egg.art;
      egg.art.visible = egg.out;
      if (!egg.isFound) {
        position.set(egg.x, position.y + clamp(egg.y - position.y, -FLOATS * dt, FLOATS * dt), 0.8);
        rotation.z = 0.12 * Math.sin(this.time * 2.2 + egg.i);
        continue;
      }
      // They come along in a row.
      const away = Math.hypot(position.x - last.x, position.y - last.y);
      if (away > CHAIN) {
        const go = ((away - CHAIN) / away) * share;
        position.x += (last.x - position.x) * go;
        position.y += (last.y - position.y) * go;
      }
      last = { x: position.x, y: position.y };
    }
    for (const counter of this.counters) {
      if (counter.shown === counter.egg.isFound) continue;
      counter.shown = counter.egg.isFound;
      paintEgg(counter.art, 0.17, { line: 0.07, color: counter.shown ? counter.egg.color : null, kind: 2 });
    }
  }
}
