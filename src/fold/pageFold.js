import { bandsOf, creaseOf, endsAlong, foldArea, toFlat, toNow, widthOf } from './crease.js';
import { FoldArt } from './foldArt.js';
import { collide, looseOn } from './loose.js';
import { FIGURE } from '../core/view.js';
import { BODY } from '../player/tuning.js';

const LEAST = 0.6; // metres; a smaller fold springs open again
const TURNS_AT = 0.3; // metres the mouse moves before it is clear which way the page folds
const SWITCH = 1.6; // how much further it has to go the other way to change that
const RIDGE = { most: 1.3, share: 0.4 }; // how wide the paper stands up while it is pulled, in metres and as a share of the fold
const STICKS_OUT = 0.15; // metres that something in the fold may stick out of it
const SIDE_ROOM = 0.02; // metres kept between the player and a crease
const PRESS_TIME = 0.17; // seconds in which the fold is pressed flat,
const SPRING_TIME = 0.24; // springs back if it isn't made,
const OPEN_TIME = 0.5; // and opens
const TELLS = 2.2; // seconds that it tells why it can't fold
const DUST = 0xcfd3dd;

const across = (axis) => (axis === 'x' ? 'y' : 'x');
const along = (axis, amount) => ({ x: 0, y: 0, [axis]: amount });

/**
 * Folding the page. Take hold of a far place and pull it over to a near one: the page between them is
 * tucked away behind, with everything on it, and the two places meet. One paper clip holds one fold.
 * A click opens it again, and whoever stands on the part that moved is carried back with it.
 *
 * Time stands still while the page moves. The world only changes in one moment: when a fold has been
 * pressed flat, or just before one opens. So while anything is seen moving, the world is as it is on
 * the open page. This is a prototype: ponds, glue, ropes, seesaws and correction fluid don't fold yet,
 * and runs with it aren't recorded.
 */
export class PageFold {
  /** The fold that is in the page now: { axis, a, b } (see crease.js), or null. */
  crease = null;
  #game;
  #ink = null; // the paper clips
  #reserves = null;
  #bounds; // of the open page
  #tucked = { items: [], drops: [], sketches: [] }; // what is in the fold, all at its place on the open page
  #drag = null; // { start, to, axis, plan }
  #motion = null; // what is still moving after the mouse let go: { age, seconds, show, done }
  #note = null; // { text, at, until }
  #label;

  constructor(game) {
    this.#game = game;
    this.#bounds = game.level.bounds;
    this.art = new FoldArt(game.view);
    this.#label = document.createElement('div');
    this.#label.className = 'ink-cost short';
    this.#label.hidden = true;
    document.body.append(this.#label);
    for (const art of game.level.root.children) if (!game.level.movers.some((mover) => mover.art === art)) this.art.print(art);
  }

  /** Call once everything is on the page. */
  start() {
    const { visuals, player } = this.#game;
    this.art.print(visuals.doodles.root);
    player.figure.mesh.traverse((o) => o.layers.set(FIGURE));
  }

  /** True while the page is moving. Time stands still then. */
  get isBusy() {
    return Boolean(this.#drag || this.#motion);
  }

  /** Where a place in the world was printed on the page. */
  toFlat(p) {
    return toFlat(this.crease, p);
  }

  /** The tool that does it, as described in drawing.js. */
  tool({ ink, reserves }) {
    this.#ink = ink;
    this.#reserves = reserves;
    return {
      press: (at) => this.#press(at),
      move: (to) => this.#pull(to),
      hold: () => {},
      release: () => this.#letGo(),
    };
  }

  #press(at) {
    if (this.#game.state !== 'play' || this.isBusy) return false;
    this.#note = null;
    if (this.crease) this.#open(at);
    else this.#drag = { start: { ...at }, to: { ...at }, axis: null, plan: null };
    return true;
  }

  #pull(to) {
    const drag = this.#drag;
    if (!drag) return;
    drag.to = { ...to };
    const far = { x: Math.abs(to.x - drag.start.x), y: Math.abs(to.y - drag.start.y) };
    if (!drag.axis && Math.max(far.x, far.y) < TURNS_AT) return;
    drag.axis ??= far.x >= far.y ? 'x' : 'y';
    if (far[across(drag.axis)] > SWITCH * far[drag.axis]) drag.axis = across(drag.axis);
    drag.plan = this.#planFold(creaseOf(drag.axis, drag.start[drag.axis], to[drag.axis], this.#kept(drag.axis)));
  }

  /** What can't be tucked away: the player, the start and the way out. */
  #kept(axis) {
    const { level, player } = this.#game;
    const stands = ({ x, y }, half) => (axis === 'x' ? { from: x - half - SIDE_ROOM, to: x + half + SIDE_ROOM } : { from: y - BODY.halfHeight - 0.02, to: y - BODY.halfHeight + 0.05 });
    const { exit } = level;
    return [
      stands(player.body.translation(), BODY.halfWidth),
      stands(level.spawn, BODY.halfWidth * 2),
      ...(exit ? [axis === 'x' ? { from: exit.x - 0.8, to: exit.x + 0.8 } : { from: exit.y - 0.3, to: exit.y + 2.5 }] : []),
    ];
  }

  /** What folding here would do: { crease, moves, solids, why }, with a reason if it can't be done. */
  #planFold(crease) {
    const { axis, a, b } = crease;
    const moves = looseOn(this.#game).map((item) => {
      const at = item.placeOn(axis);
      if (at <= a) return { item, side: -1, by: along(axis, 0) };
      if (at >= b) return { item, side: 1, by: along(axis, a - b) };
      return { item, side: 0, by: along(axis, 0) };
    });
    const stuck = b - a > LEAST && moves.find(({ item, side }) => side === 0 && (item.box[axis][0] < a - STICKS_OUT || item.box[axis][1] > b + STICKS_OUT));
    const fold = (area) => foldArea(crease, area);
    if (stuck) return { crease, moves, fold, why: 'Something sticks out of the fold' };
    return { crease, moves, fold, why: b - a < LEAST ? null : this.#makeRoom(crease, moves, fold) };
  }

  /**
   * Things that lie across a crease can end up inside of what comes to lie beside them. Move
   * them aside if that helps. Gives a reason if it doesn't.
   */
  #makeRoom({ axis, a, b }, moves, fold) {
    const ground = this.#game.level.ground.printed.flatMap((area) => (fold ? fold(area) : [area]));
    const seam = { low: a, high: fold ? b : a };
    const solid = { areas: ground, by: along(axis, 0) };
    const hits = (move) => {
      const one = { areas: move.item.areas, by: move.by };
      if (collide(one, solid)) return true;
      return moves.some((other) => other.side !== move.side && (fold ? other.side !== 0 : true) && collide(one, { areas: other.item.areas, by: other.by }));
    };
    for (const move of moves) {
      const [low, high] = move.item.box[axis];
      const over = move.side < 0 ? high - seam.low : move.side > 0 ? seam.high - low : 0;
      if (over <= 0 || !hits(move)) continue;
      const by = { ...move.by, [axis]: move.by[axis] + move.side * (over + SIDE_ROOM) };
      if (hits({ ...move, by })) return move.item.isPlayer ? 'No room for you there' : 'Something is in the way';
      move.by = by;
    }
    return null;
  }

  #letGo() {
    const drag = this.#drag;
    this.#drag = null;
    if (!drag?.plan) return;
    const { crease, why } = drag.plan;
    const width = widthOf(crease);
    const isMade = !why && width >= LEAST;
    if (why) this.#tell(why, drag.to);
    if (isMade) {
      const ridge = ridgeOf(width);
      this.#move(PRESS_TIME, (t) => this.#show(crease, width, ridge * (1 - t * t)), () => this.#fold(drag.plan));
      return;
    }
    const { a, b, way } = crease;
    this.#move(SPRING_TIME, (t) => {
      const left = width * (1 - t) ** 2;
      this.#show(way < 0 ? { ...crease, a: b - left } : { ...crease, b: a + left }, left, ridgeOf(left), Boolean(why));
    });
  }

  #move(seconds, show, done = () => {}) {
    this.#motion = { age: 0, seconds, show, done };
  }

  /** The page is pressed flat. Now everything is where it was pulled to. */
  #fold({ crease, moves, fold }) {
    const { axis, a, b, way } = crease;
    const { level, weather, visuals, drawing } = this.#game;
    const by = a - b;
    this.crease = { axis, a, b };
    this.#reserves.take(this.#ink, 1);
    for (const { item, side, by: step } of moves) {
      if (side) item.move(step);
      else {
        item.tuck(true);
        this.#tucked.items.push(item);
      }
    }
    level.ground.refold(fold);
    this.#shiftPrinted((p) => toNow(this.crease, p));
    const paint = weather?.paint;
    if (paint) {
      for (let i = paint.count - 1; i >= 0; i--) {
        const p = { x: paint.x[i], y: paint.y[i] };
        const to = toNow(this.crease, p);
        if (to) paint.shift(i, to.x - p.x, to.y - p.y);
        else {
          this.#tucked.drops.push({ ...p, tint: paint.tint[i] });
          paint.remove(i);
        }
      }
    }
    // The side that was pulled is the one that moved on the screen.
    if (way > 0) this.#game.view.camera.position[axis] += by;
    this.#settle();
    this.art.setEnds(this.crease, endsAlong(this.crease, level.solids.map(({ points }) => points)));
    const { x, y } = this.#game.view.camera.position;
    const seam = { x, y, [axis]: a };
    const other = across(axis);
    for (let k = -4; k <= 4; k++) drawing.bits.spray({ ...seam, [other]: seam[other] + k * 1.3 }, DUST, 2, 2.4);
    visuals.knocks.spread(seam.x, seam.y, 0.8);
  }

  /** Open the page again. The world changes at once, and then it is shown. */
  #open(at) {
    const { crease } = this;
    const { axis, a, b } = crease;
    const { items, drops } = this.#tucked;
    const moves = looseOn(this.#game).map((item) => {
      const isLow = item.placeOn(axis) <= a;
      return { item, side: isLow ? -1 : 1, by: along(axis, isLow ? 0 : b - a) };
    });
    const back = items.map((item) => ({ item, side: 0, by: along(axis, 0) }));
    const why = this.#makeRoom(crease, [...moves, ...back], null);
    if (why) {
      this.#tell(why, at);
      this.#move(SPRING_TIME, (t) => this.art.setWarning(1 - t), () => this.art.setWarning(0));
      return;
    }
    const { level, weather } = this.#game;
    const rides = moves.find(({ item }) => item.isPlayer).side > 0;
    this.crease = null;
    this.#reserves.take(this.#ink, -1);
    for (const { item, by } of moves) item.move(by);
    for (const item of items) item.tuck(false);
    level.ground.refold(null);
    this.#shiftPrinted((p) => toFlat(crease, p));
    const paint = weather?.paint;
    if (paint) {
      for (let i = 0; i < paint.count; i++) {
        const p = { x: paint.x[i], y: paint.y[i] };
        const to = toFlat(crease, p);
        paint.shift(i, to.x - p.x, to.y - p.y);
      }
      for (const { x, y, tint } of drops) paint.add(x, y, 0, 0, tint);
    }
    this.#tucked = { items: [], drops: [], sketches: [] };
    this.art.setEnds(null, []);
    this.#settle();
    // The page opens away from the player, who stays in the same place on the screen.
    const width = b - a;
    if (rides) this.#game.view.camera.position[axis] += width;
    this.#move(OPEN_TIME, (t) => {
      const open = width * (1 - (1 - t) ** 3);
      this.art.show({
        axis,
        bands: bandsOf({ from: a, to: a + open }, { from: a, to: b }),
        isPlayerHigh: rides,
        shift: rides ? open - width : 0,
        ridge: { from: a, to: a + open, height: (1 - open / width) ** 0.7 * Math.min(1, open) },
      });
    });
  }

  /** Splats and sketches are on the page, so they go with it. `place` gives null for what is tucked away. */
  #shiftPrinted(place) {
    const { visuals, drawing, view, weatherArt } = this.#game;
    weatherArt?.paint?.reset(); // damp paper just looks dry
    for (const { position, userData } of visuals.splats.root.children) {
      const to = userData.tucked ?? place(position);
      userData.tucked = to ? null : { x: position.x, y: position.y };
      if (to) Object.assign(position, { x: to.x, y: to.y });
      else position.y = 1e4; // out of sight
    }
    for (const { sketch, raw, shape } of this.#tucked.sketches) {
      sketch.restore(view.scene, raw, shape);
      drawing.sketches.push(sketch);
    }
    const back = this.#tucked.sketches.map(({ sketch }) => sketch);
    this.#tucked.sketches = [];
    for (const sketch of drawing.sketches.filter((s) => !back.includes(s))) {
      const { raw, shape } = sketch;
      // A sketch isn't cut either. It goes with its middle.
      const middle = raw[raw.length >> 1];
      const to = place(middle);
      if (to) {
        const move = (p) => ({ x: p.x + to.x - middle.x, y: p.y + to.y - middle.y });
        sketch.set(raw.map(move), { ...shape, points: shape.points.map(move) });
      } else {
        this.#tucked.sketches.push({ sketch, raw, shape });
        drawing.sketches = drawing.sketches.filter((s) => s !== sketch);
        sketch.dispose();
      }
    }
    drawing.forgetUndo();
  }

  /** After the world changed: the start and the edges of the page are elsewhere, and nothing sleeps on. */
  #settle() {
    const { level, player, physics } = this.#game;
    const { x, y } = level.spawn;
    const feet = toNow(this.crease, { x, y: y - BODY.halfHeight + 0.04 });
    player.spawn = { x: feet.x, y: feet.y + BODY.halfHeight - 0.04 };
    const { right, top } = this.#bounds;
    level.bounds = { ...this.#bounds, ...(this.crease && { [this.crease.axis === 'x' ? 'right' : 'top']: (this.crease.axis === 'x' ? right : top) - widthOf(this.crease) }) };
    const { motor } = player;
    if (motor.ledge) motor.letGo();
    if (motor.grip) motor.leaveRope();
    physics.world.forEachRigidBody((body) => body.isDynamic() && body.wakeUp());
  }

  /** Show a fold that is being made, with this much tucked away and a ridge this wide. */
  #show({ axis, a, b, way }, width, ridge, isWrong = false) {
    // Pulled down or to the left, the ridge runs ahead of what is pulled, and otherwise the other way around.
    const at = way < 0 ? { from: a - ridge, to: a } : { from: a, to: a + ridge };
    this.art.show({
      axis,
      bands: bandsOf(at, { from: at.from, to: way < 0 ? b : b + ridge }),
      isPlayerHigh: this.#game.player.body.translation()[axis] - (axis === 'y' ? BODY.halfHeight - 0.04 : 0) >= b,
      shift: way < 0 ? 0 : -width,
      ridge: { ...at, height: Math.min(1, ridge / 0.9), isWrong },
    });
  }

  /** Call at the start of every drawn frame. */
  update(realDt) {
    const { loop, visuals, view } = this.#game;
    const motion = this.#motion;
    if (motion) {
      motion.age += realDt;
      const t = Math.min(1, motion.age / motion.seconds);
      if (t < 1) motion.show(t);
      else {
        this.#motion = null;
        this.art.show(null);
        motion.done();
      }
    } else if (this.#drag?.plan) {
      const { crease, why } = this.#drag.plan;
      this.#show(crease, widthOf(crease), ridgeOf(widthOf(crease)), Boolean(why));
      if (why) this.#tell(why, this.#drag.to);
      else this.#note = null;
    } else this.art.show(null);
    this.art.setCrease(this.crease);
    visuals.keepsColor = this.isBusy;
    if (this.isBusy) loop.timeScale = 0;
    const note = this.#note;
    if (note && performance.now() > note.until) this.#note = null;
    this.#label.hidden = !this.#note;
    if (!this.#note) return;
    if (this.#label.textContent !== note.text) this.#label.textContent = note.text;
    const { x, y } = view.worldToScreen(note.at.x, note.at.y);
    this.#label.style.transform = `translate(${x}px, ${y}px) translate(-50%, 28px)`;
  }

  #tell(text, at) {
    this.#note = { text, at: { ...at }, until: performance.now() + TELLS * 1000 };
  }

  /** An open page, for a new start. Call it before anything else starts over. */
  reset() {
    this.#drag = this.#motion = this.#note = null;
    const { items, sketches } = this.#tucked;
    for (const item of items) item.tuck(false);
    this.#tucked = { items: [], drops: [], sketches: [] };
    sketches.length = 0; // they are off the page already
    this.art.show(null);
    this.art.setWarning(0);
    if (!this.crease) return;
    this.crease = null;
    this.art.setEnds(null, []);
    this.#game.level.ground.refold(null);
    this.#settle();
  }

  dispose() {
    this.#label.remove();
    this.art.dispose();
    this.#game.visuals.keepsColor = false;
  }
}

const ridgeOf = (width) => Math.min(RIDGE.most, width * RIDGE.share);
