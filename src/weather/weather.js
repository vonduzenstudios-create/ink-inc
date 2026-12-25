import { downOf } from '../core/tilt.js';
import { AIR_DENSITY, airOf } from './air.js';
import { Drafts, withDrafts } from './drafts.js';
import { DROP, DROP_AREA, Paint } from './paint.js';
import { FILM, Pool, WATER_DENSITY } from './pool.js';
import { CELL, Silhouette } from './silhouette.js';

// How hard water and air push on a piece of outline, compared to stopping dead what flows into it.
const WATER_FRONT = 1.1; // on a side that moves into the water
const WATER_BACK = 0.4; // and the pull on a side that moves away from it
const WATER_RUB = 0.11; // along the outline, which lets a turning loop paddle itself along
const WATER_CALMS = 0.7; // metres per second of extra drag up and down, so that things stop bobbing and rolling
const AIR_FRONT = 1.3;
const AIR_BACK = 0.7;
const AIR_RUB = 0.02;
const TWIRL = 1.5; // how hard wind turns a pinwheel
const FEEL_AIR = 0.9; // metres in front of a piece at which the wind that meets it is measured
const FEEL_LOSS = 1.65; // and how much faster it would be there on a finer grid (from plates held in a steady wind)

const RISE = 5; // metres per second at which helium with nothing to carry stops speeding up
const DRIFT = 40; // the same sideways: how fast the air would have to go by to push as hard as helium lifts
const FEEL_GAS = 0.6; // metres outside a balloon at which the wind that carries it is measured
const THIN = 4; // metres below the top of the page where helium starts to lift less

const SQUEEZED = { land: 1, ink: 4 }; // times what it could carry that water has to push with to count as squeezed
const PAINT_CALMS = 6; // share of its speed per second that land loses among drops
const FLUNG = 0.3; // metres per second that squeezed drops can speed something up to
const WATER_HOLDS = 0.3; // share of a body's weight that painted water must hold up for it to count as floating
const POUR_IN = 3.8; // square metres of water per second that come in over an edge 1 m under
const JOINS = 0.12; // metres of water that a pool must have for painted water to become part of it
const SOFT = 0.45; // water that falls into water throws up less than a solid thing does
const SPLASH_SPEED = 1.6; // metres per second at which something hits the water hard enough to splash

/**
 * Water and wind, and what they do to everything that moves.
 *
 * Objects are plain data: { key, shape, outlines, pose, body, art, lifts, onCargo, onLoad }.
 * - key stays the same for as long as it is the same object
 * - shape changes whenever the object has bent into another shape. It can be left out.
 * - outlines() describes its shape, for Silhouette
 * - pose is { x, y, angle }
 * - body is its Rapier body. Without one the object still stirs the water and turns the wind,
 *   but isn't pushed itself, which is what playing back a recording needs.
 * - art is the three.js object that shows it, already placed for the frame being drawn. Without
 *   one it is drawn at its pose.
 * - lifts lists the helium in it: { kg, centre, spread, owner }. It can be left out.
 * - carries is true while the player's weight is on it, which the physics adds after this
 * - solid is true if nothing can be inside it, not even water, such as for a crate
 * - onCargo(cargo) is told when the water it carries changes: { area, centre, inertia, density }
 * - onLoad(loads) is told what pushes on each part: a Map from owner to { fx, fy, torque }
 */
export class Weather {
  /** Things that just hit the water: { x, y, speed, size }. Emptied by whoever draws them. */
  splashes = [];

  /** Radians that the page is tipped, and which way things fall on it then. */
  angle = 0;
  down = { x: 0, y: -1 };

  #afloat = new Set(); // handles of bodies that water or helium holds up
  #isFresh = true; // until the first step after a start or a jump in a recording
  #shapes = new Map(); // key: { silhouette, object, sides }

  constructor({ water = [], winds = [], drafts = [], solids = [], bounds, ink }, gravity = 20) {
    this.top = bounds?.top ?? Infinity;
    this.gravity = gravity;
    this.pools = water.length ? [new Pool(water, solids, gravity, bounds)] : [];
    /** The warm air over fires. It has to be told which of them burn (`isLit`). */
    this.drafts = drafts.length ? new Drafts(drafts) : null;
    this.air = withDrafts(winds.length ? airOf(winds, solids, this.pools) : null, this.drafts);
    /** Drops of water that the player paints. */
    this.paint = ink?.watercolor ? new Paint(solids, gravity, (bounds?.bottom ?? -Infinity) - 10) : null;
  }

  /** The page is tipped by some radians, right side down. Call it before `update`. */
  lean(angle) {
    if (angle === this.angle) return;
    this.angle = angle;
    this.down = downOf(angle);
    for (const pool of this.pools) pool.lean(angle);
    this.air?.lean(angle);
    this.paint?.lean(angle);
  }

  /** Part of the level's ground was erased, or put back. */
  setGround(solids) {
    for (const pool of this.pools) pool.setGround(solids);
    this.air?.setGround(solids);
    this.paint?.setGround(solids);
  }

  /** The shapes in the water and wind now: [{ silhouette, object }]. */
  get shapes() {
    return this.#shapes.values();
  }

  /** Put the water at rest and forget every object. */
  reset() {
    this.#shapes.clear();
    this.#afloat.clear();
    this.splashes = [];
    this.#isFresh = true;
    this.lean(0);
    for (const pool of this.pools) pool.reset();
    this.air?.reset();
    this.paint?.reset();
  }

  /** Let drops of water flow. Call it after the physics step, with objects where they are now. */
  flow(dt, objects) {
    const { paint } = this;
    if (!paint) return;
    paint.update(dt, objects);
    if (!this.pools.length) return;
    // What falls into a pool becomes part of it.
    for (let i = paint.count - 1; i >= 0; i--) {
      const [x, y] = [paint.x[i], paint.y[i]];
      const pool = this.poolAt(x, y + DROP / 2);
      if (!pool || pool.depthAt(x, y) < JOINS || this.isInside(x, y)) continue;
      const speed = -paint.vy[i];
      paint.remove(i);
      pool.pour(x, y, DROP_AREA);
      if (speed > SPLASH_SPEED) this.#noteSplash(x, pool.surfaceAt(x, y), speed * SOFT, DROP);
    }
  }

  /** One fixed step. Call it before the physics step. */
  update(dt, objects) {
    this.#meet(objects);
    this.#afloat.clear();
    for (const shape of this.#shapes.values()) {
      const { silhouette, object } = shape;
      const spilled = silhouette.tilt(object.pose.angle - this.angle); // what it can hold goes by which way is down
      if (spilled) this.#give(object.pose, spilled);
      if (spilled || shape.sides === undefined || shape.revision !== silhouette.revision) {
        shape.sides = silhouette.facets.map((facet) => silhouette.sidesOf(facet));
        shape.revision = silhouette.revision;
        if (silhouette.water || shape.laden) this.#tellCargo(shape);
      }
      this.#takeRoom(shape);
    }
    for (const pool of this.pools) {
      if (this.#isFresh) pool.makeRoom();
      pool.settle();
    }
    this.#isFresh = false;
    for (const shape of this.#shapes.values()) {
      this.#act(shape, dt);
      if (shape.object.vane) this.#twirl(shape.object, dt);
    }
    for (const pool of this.pools) {
      if (this.air) for (let i = 0; i < pool.count; i++) pool.wind[i] = this.air.at(pool.columnX(i), pool.level + 0.8).x;
      pool.update(dt);
    }
    this.air?.update(dt);
  }

  /** True if water or helium held up some of a body in the last step. */
  isAfloat(body) {
    return this.#afloat.has(body.handle);
  }

  /** The pool that has water at (x, y), or undefined. */
  poolAt(x, y) {
    return this.pools.find((pool) => pool.surfaceAt(x, y) > y && pool.depthAt(x, y) > FILM);
  }

  /** True if a point is under water, and not in a dry space such as the inside of a boat. */
  isWet({ x, y }) {
    return Boolean(this.poolAt(x, y)) && !this.isInside(x, y);
  }

  /** The same, and also true in water that the player painted. */
  isUnderWater({ x, y }) {
    return this.isWet({ x, y }) || (this.paint?.fullnessAt(x, y) ?? 0) > 0.5;
  }

  /** True if a point is in a space that holds no water, such as the inside of a boat. */
  isInside(x, y) {
    for (const { silhouette, object } of this.#shapes.values()) {
      const at = toLocal(object.pose, x, y);
      if (silhouette.isDry(at.x, at.y) || silhouette.isAbove(at.x, at.y)) return true;
    }
    return false;
  }

  /** What flows past a point: its speed, how dense it is, and whether it is water. */
  flowAt(x, y) {
    const pool = this.poolAt(x, y);
    if (pool) return { x: pool.speedAt(x, y), y: 0, density: WATER_DENSITY, wet: true };
    const { x: vx, y: vy } = this.air?.at(x, y) ?? STILL;
    return { x: vx, y: vy, density: AIR_DENSITY, wet: false };
  }

  /** Something that isn't an object, such as the player, falls in. */
  splashAt(x, y, speed, size = 0.6) {
    const pool = this.poolAt(x, y);
    if (!pool) return;
    pool.splash(x, y, speed, size);
    this.splashes.push({ x, y: pool.surfaceAt(x, y), speed, size });
  }

  /** Notice objects that are new or gone. Water in the ones that are gone runs back. */
  #meet(objects) {
    const old = this.#shapes;
    this.#shapes = new Map();
    for (const object of objects) {
      const shape = old.get(object.key) ?? { silhouette: new Silhouette(object.outlines(), object.solid), bent: object.shape, laden: false };
      old.delete(object.key);
      if (shape.bent !== object.shape) {
        const before = shape.silhouette;
        shape.silhouette = new Silhouette(object.outlines(), object.solid);
        shape.bent = object.shape;
        this.#give(object.pose, shape.silhouette.replace(before));
        shape.sides = undefined;
      }
      shape.object = object;
      this.#shapes.set(object.key, shape);
    }
    for (const { silhouette, object } of old.values()) if (silhouette.water) this.#give(object.pose, silhouette.water);
  }

  /** Water that ran out of something falls into the pool below it, if there is one. */
  #give({ x, y }, area) {
    if (area) this.pools[0]?.pour(x, y, area);
  }

  #poolNear({ silhouette, object: { pose } }) {
    const { reach } = silhouette;
    return this.pools.find((p) => pose.x + reach > p.x && pose.x - reach < p.right && (pose.y - reach < p.level + 2 || p.hasLeant));
  }

  /**
   * Tell the water how much room an object takes up below its average surface. Leaving out the
   * waves matters: water that an object lifts would cover more of it, and lift itself further.
   */
  #takeRoom(shape) {
    const pool = this.#poolNear(shape);
    if (!pool) return;
    eachCell(shape, (rx, ry, x, y) => {
      const share = Math.min(1, (pool.calmAt(x, y) - y) / CELL + 0.5);
      if (share > 0) pool.displace(x, y, share * CELL ** 2);
    });
  }

  #act(shape, dt) {
    const { silhouette, object } = shape;
    const { pose, body } = object;
    const push = new Push(pose, body, shape.last, dt);
    shape.last = pose;
    const pool = this.#poolNear(shape);
    if (pool) {
      this.#fill(shape, pool, dt);
      this.#float(shape, pool, push);
    }
    this.#rub(shape, pool, push);
    if (body) for (const lift of object.lifts ?? []) this.#lift(object, lift, push);
    if (silhouette.water) this.#carry(shape, push);
    for (const each of this.#pushesOfPaint(shape, dt)) push.add(each);
    if (body && object.solid && push.painted > 0) this.#steady(body, silhouette.reach / 2, push);
    if (body && this.paint && push.painted > WATER_HOLDS * body.mass() * this.gravity) this.#afloat.add(body.handle);
    if (!body) return;
    const loads = push.apply(dt);
    this.drafts?.hold(body, dt);
    object.onLoad?.(loads);
  }

  /**
   * What drops of water do to an object. Drops that are crushed between it and the ground push
   * back far too hard. That may stop the object, but not fling it away. Only as much as water
   * could carry goes on pushing it once it moves.
   */
  #pushesOfPaint({ silhouette, object: { key, body, solid } }, dt) {
    const pushes = this.paint?.pushesOn(key) ?? [];
    if (!pushes.length || !body) return pushes;
    const cells = silhouette.hollows.reduce((sum, hollow) => sum + hollow.cells.length, silhouette.solid.length);
    const mass = body.mass();
    const most = Math.max(cells * CELL ** 2 * WATER_DENSITY, mass) * this.gravity * (solid ? SQUEEZED.land : SQUEEZED.ink);
    const { x: vx, y: vy } = body.linvel();
    const fx = pushes.reduce((sum, push) => sum + push.fx, 0);
    const fy = pushes.reduce((sum, push) => sum + push.fy, 0);
    const shareOf = (force, speed) => (force > most ? Math.min(1, (most + (mass * Math.max(0, FLUNG - speed)) / dt) / force) : 1);
    // A bucket can hold more than its own weight, so there is no limit downward.
    const share = Math.min(shareOf(Math.abs(fx), vx * Math.sign(fx)), shareOf(fy, vy));
    if (share === 1) return pushes;
    return pushes.map((push) => ({ ...push, fx: push.fx * share, fy: push.fy * share, torque: push.torque * share }));
  }

  /** Land that lies among drops trembles from their many small knocks. Real water would dampen that. */
  #steady(body, half, push) {
    const mass = body.mass();
    const under = Math.min(1, push.painted / (mass * this.gravity) / WATER_HOLDS);
    const c = (mass * PAINT_CALMS * under) / 2;
    for (const side of [-half, half]) {
      push.drag(push.cx + side, push.cy, 0, 1, c, 0, 0, 0);
      push.drag(push.cx, push.cy + side, 1, 0, c, 0, 0, 0);
    }
  }

  /** Water comes in over the lowest edge of a hollow that is under the surface. */
  #fill(shape, pool, dt) {
    const { silhouette, object: { pose } } = shape;
    let changed = false;
    for (const hollow of silhouette.hollows) {
      hollow.pouring = 0;
      const lip = toWorld(pose, hollow.lip.x, hollow.lip.y);
      const over = pool.surfaceAt(lip.x, lip.y) - (this.angle ? lip.y : pose.y + hollow.spill);
      const room = hollow.capacity - hollow.water;
      if (over <= 0 || room <= 1e-6) continue;
      const wanted = Math.min(room, POUR_IN * over ** 1.5 * dt);
      const got = -pool.pour(lip.x, lip.y, -wanted);
      hollow.water += got;
      hollow.pouring = got / dt;
      changed = true;
    }
    if (changed) this.#tellCargo(shape);
  }

  #tellCargo(shape) {
    const { silhouette, object } = shape;
    const cargo = silhouette.cargo();
    shape.laden = cargo !== null;
    object.onCargo?.(cargo && { ...cargo, density: WATER_DENSITY });
  }

  /**
   * Every bit of the object that keeps water out pushes up with the weight of the water it
   * takes the place of. The sum is what makes things float level, lean or roll over.
   */
  #float(shape, pool, push) {
    const lift = WATER_DENSITY * this.gravity * -this.down.y * CELL ** 2;
    eachCell(shape, (rx, ry, x, y, owner) => {
      const share = Math.min(1, (pool.surfaceAt(x, y) - y) / CELL + 0.5);
      if (share > 0) push.force(rx, ry, -lift * share * pool.slopeAt(x, y), lift * share, owner);
    });
    if (push.lifted) this.#afloat.add(push.body.handle);
  }

  /**
   * Helium pulls up on the shape it is in. The air gets thin near the top of the page, so a
   * balloon comes to rest there instead of leaving. Something that light feels the air far more
   * than ink does, or it would shoot up like a rocket and swing forever.
   */
  #lift({ pose, carries }, { kg, centre, spread, owner }, push) {
    const at = toWorld(pose, centre.x, centre.y);
    const [rx, ry] = [at.x - pose.x, at.y - pose.y];
    const newtons = kg * this.gravity;
    const pull = newtons * Math.min(1, Math.max(0, (this.top - at.y) / THIN));
    push.force(rx, ry, -this.down.x * pull, -this.down.y * pull, owner);
    const wind = this.#windPast(at, spread * Math.SQRT2 + FEEL_GAS);
    if (carries) push.dragMoved(rx, ry, newtons / DRIFT, newtons / RISE, spread, wind, owner);
    else for (const side of [-spread, spread]) {
      push.drag(rx + side, ry, 0, 1, newtons / RISE / 2, wind.x, wind.y, owner);
      push.drag(rx, ry + side, 1, 0, newtons / DRIFT / 2, wind.x, wind.y, owner);
    }
    this.#afloat.add(push.body.handle);
  }

  /** The wind that blows past something: the air inside it is still, so look above and below it. */
  #windPast({ x, y }, reach) {
    if (!this.air) return STILL;
    const above = this.air.at(x, y + reach);
    const below = this.air.at(x, y - reach);
    return { x: (above.x + below.x) / 2, y: (above.y + below.y) / 2 };
  }

  /** Water inside already counts as part of the body's weight. This tells which parts it rests on. */
  #carry({ silhouette, object: { pose } }, push) {
    const cos = Math.cos(pose.angle);
    const sin = Math.sin(pose.angle);
    const weight = WATER_DENSITY * this.gravity * CELL ** 2;
    for (const { cells, water } of silhouette.hollows) {
      const count = Math.min(cells.length, water / CELL ** 2);
      for (let i = 0; i < count; i++) {
        const lx = silhouette.xOf(cells[i]);
        const ly = silhouette.yOf(cells[i]);
        const newtons = weight * Math.min(1, count - i);
        push.load(silhouette.owner[cells[i]], lx * cos - ly * sin, lx * sin + ly * cos, this.down.x * newtons, this.down.y * newtons);
      }
    }
  }

  /**
   * The blades of a pinwheel are bent out of the page, so wind from any side turns it the same way,
   * until their tips go about as fast as the wind. An outline alone can't know that.
   */
  #twirl({ body, pose, vane }, dt) {
    if (!this.air || !body) return;
    let speed = 0;
    for (const [side, up] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const wind = this.air.at(pose.x + side * vane * 1.2, pose.y + up * vane * 1.2);
      speed += Math.hypot(wind.x, wind.y) / 4;
    }
    const lacks = speed / vane - body.angvel();
    if (speed < 0.3 || lacks <= 0) return;
    body.applyTorqueImpulse(AIR_DENSITY * vane ** 3 * speed * lacks * TWIRL * dt, true);
  }

  /** Water and air push on every piece of outline that they flow against. */
  #rub(shape, pool, push) {
    const { silhouette, object: { pose, vane }, sides } = shape;
    const air = vane ? null : this.air; // a pinwheel has its own rule for wind
    const cos = Math.cos(pose.angle);
    const sin = Math.sin(pose.angle);
    const across = air ? spanOf(silhouette, cos, sin) : 0;
    silhouette.facets.forEach((facet, i) => {
      const rx = facet.x * cos - facet.y * sin;
      const ry = facet.x * sin + facet.y * cos;
      const nx = facet.nx * cos - facet.ny * sin;
      const ny = facet.nx * sin + facet.ny * cos;
      const x = pose.x + rx;
      const y = pose.y + ry;
      const [front, back] = sides[i];
      const v = push.speedAt(rx, ry);
      const surface = pool ? pool.surfaceAt(x, y) : -Infinity;
      const wet = surface > y;
      if (wet) {
        const flowing = pool.speedAt(x, y);
        const into = (v.x - flowing) * nx + v.y * ny;
        const along = (v.x - flowing) * -ny + v.y * nx;
        const share = pushOn(into, front, back, WATER_FRONT, WATER_BACK);
        const c = (WATER_DENSITY * facet.length) / 2;
        push.drag(rx, ry, nx, ny, c * share * Math.abs(into), flowing, 0, facet.owner);
        if (front || back) {
          push.drag(rx, ry, -ny, nx, c * WATER_RUB * (Math.abs(along) + 0.2), flowing, 0, facet.owner);
          push.drag(rx, ry, 0, 1, c * WATER_CALMS * Math.abs(ny), 0, 0, facet.owner);
        }
        if (facet.wet === false && Math.abs(into) > SPLASH_SPEED) this.#splash(pool, x, y, surface, Math.abs(into), facet.length, shape);
      } else if (air) {
        const wind = this.#windOn(x, y, nx, ny, across);
        const into = (v.x - wind.x) * nx + (v.y - wind.y) * ny;
        const share = pushOn(into, front, back, AIR_FRONT, AIR_BACK);
        const c = (AIR_DENSITY * facet.length) / 2;
        push.drag(rx, ry, nx, ny, c * share * Math.abs(into), wind.x, wind.y, facet.owner);
        const along = (v.x - wind.x) * -ny + (v.y - wind.y) * nx;
        push.drag(rx, ry, -ny, nx, c * AIR_RUB * Math.abs(along), wind.x, wind.y, facet.owner);
        // The outline runs along (-ny, nx).
        const hx = (-ny * facet.length) / 2;
        const hy = (nx * facet.length) / 2;
        if (front || back) air.block(x - hx, y - hy, x + hx, y + hy);
      }
      facet.wet = wet;
    });
  }

  /**
   * The wind that a piece of outline meets. The air right in front of a sail has already slowed
   * down because of that sail, so look a little ahead and allow for how much it slowed there.
   */
  #windOn(x, y, nx, ny, span) {
    const a = this.air.at(x + nx * FEEL_AIR, y + ny * FEEL_AIR);
    const b = this.air.at(x - nx * FEEL_AIR, y - ny * FEEL_AIR);
    const fromFront = -(a.x * nx + a.y * ny);
    const fromBack = b.x * nx + b.y * ny;
    if (fromFront <= 0 && fromBack <= 0) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const [ahead, speed, side] = fromFront > fromBack ? [a, fromFront, -1] : [b, fromBack, 1];
    const more = speed * (Math.min(2, Math.hypot(FEEL_AIR, span / 2) / FEEL_AIR) * FEEL_LOSS - 1) * side;
    return { x: ahead.x + nx * more, y: ahead.y + ny * more };
  }

  #splash(pool, x, y, surface, speed, length, { silhouette, object: { pose } }) {
    pool.splash(x, y, speed * length * 2, 0.5);
    // Drops fly up beside a hull, not inside it.
    const near = silhouette.facets.map((facet) => toWorld(pose, facet.x, facet.y)).filter((p) => p.y < surface + 0.6);
    const left = Math.min(x, ...near.map((p) => p.x)) - 0.1;
    const right = Math.max(x, ...near.map((p) => p.x)) + 0.1;
    this.#noteSplash(x - left < right - x ? left : right, surface, speed, length);
  }

  /** Splashes that happen in the same place are drawn as one. */
  #noteSplash(x, y, speed, length) {
    const last = this.splashes.at(-1);
    if (last && Math.abs(last.x - x) < 0.6) {
      last.speed = Math.max(last.speed, speed);
      last.size += length;
    } else if (this.splashes.length < 40) this.splashes.push({ x, y, speed, size: length });
  }
}

const STILL = { x: 0, y: 0 };

/** Visit every bit of an object that keeps water out, with its place from the object's origin and in the world. */
function eachCell({ silhouette, object: { pose } }, visit) {
  const { solid, hollows, owner } = silhouette;
  const cos = Math.cos(pose.angle);
  const sin = Math.sin(pose.angle);
  const each = (cell) => {
    const lx = silhouette.xOf(cell);
    const ly = silhouette.yOf(cell);
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos;
    visit(rx, ry, pose.x + rx, pose.y + ry, owner[cell]);
  };
  solid.forEach(each);
  for (const { cells } of hollows) cells.forEach(each);
}

/** How much of the full push a piece takes from its two sides, when it moves along its normal. */
function pushOn(into, front, back, ahead, behind) {
  return into > 0 ? front * ahead + back * behind : back * ahead + front * behind;
}

/** Height of a shape across a level wind. */
function spanOf({ facets }, cos, sin) {
  let low = Infinity;
  let high = -Infinity;
  for (const { x, y } of facets) {
    const h = x * sin + y * cos;
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  return high - low;
}

export function toWorld({ x, y, angle }, lx, ly) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x + lx * cos - ly * sin, y: y + lx * sin + ly * cos };
}

export function toLocal({ x, y, angle }, wx, wy) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: (wx - x) * cos + (wy - y) * sin, y: (wy - y) * cos - (wx - x) * sin };
}

/**
 * Adds up the forces on one body in a step. Drag is worked out for the speed that the body
 * will have after the step, not the one before it. Otherwise water would throw light drawings
 * back faster than they came in.
 */
class Push {
  painted = 0; // newtons that painted water pushes up with
  #fx = 0;
  #fy = 0;
  #torque = 0;
  // Resistance: how much force each speed (x, y, turning) meets. It is symmetric.
  #k = { xx: 0, xy: 0, yy: 0, xt: 0, yt: 0, tt: 0 };
  #drags = [];
  #loads = new Map();

  constructor(pose, body, last, dt) {
    this.body = body;
    this.dt = dt;
    this.moved = last && { x: (pose.x - last.x) / dt, y: (pose.y - last.y) / dt };
    if (!body) {
      // In a recording, speeds have to be read from how far things moved.
      const turn = last ? pose.angle - last.angle : 0;
      this.cx = this.cy = 0;
      this.v = last ? { x: (pose.x - last.x) / dt, y: (pose.y - last.y) / dt } : { x: 0, y: 0 };
      this.spin = Math.atan2(Math.sin(turn), Math.cos(turn)) / dt;
      return;
    }
    const c = body.worldCom();
    this.cx = c.x - pose.x;
    this.cy = c.y - pose.y;
    this.v = body.linvel();
    this.spin = body.angvel();
  }

  get lifted() {
    return this.#fy > 0;
  }

  speedAt(rx, ry) {
    return { x: this.v.x - this.spin * (ry - this.cy), y: this.v.y + this.spin * (rx - this.cx) };
  }

  /** (rx, ry) is the place it works at, from the body's origin in world directions. */
  force(rx, ry, fx, fy, owner) {
    if (!this.body) return;
    this.#fx += fx;
    this.#fy += fy;
    this.#torque += (rx - this.cx) * fy - (ry - this.cy) * fx;
    this.load(owner, rx, ry, fx, fy);
  }

  /** The same for the whole push on one part, with its torque about the body's origin. */
  add({ owner, fx, fy, torque }) {
    if (!this.body) return;
    this.painted += fy;
    this.#fx += fx;
    this.#fy += fy;
    this.#torque += torque - (this.cx * fy - this.cy * fx);
    this.#share(owner, fx, fy, torque);
  }

  /** Resist moving along n through something that itself moves at (ux, uy). */
  drag(rx, ry, nx, ny, c, ux, uy, owner) {
    if (!this.body || c <= 0) return;
    const x = rx - this.cx;
    const y = ry - this.cy;
    const turn = x * ny - y * nx;
    const speed = this.v.x * nx + this.v.y * ny + this.spin * turn - ux * nx - uy * ny;
    this.#fx -= c * speed * nx;
    this.#fy -= c * speed * ny;
    this.#torque -= c * speed * turn;
    const k = this.#k;
    k.xx += c * nx * nx;
    k.xy += c * nx * ny;
    k.yy += c * ny * ny;
    k.xt += c * nx * turn;
    k.yt += c * ny * turn;
    k.tt += c * turn * turn;
    this.#drags.push({ rx, ry, nx, ny, c, speed, turn, owner });
  }

  /**
   * Resist how fast the body really moved in the last step. For something with a load, that is
   * slower than its speed right now, because the load is only felt when the step is worked out. Going by that
   * speed, a balloon that can just carry the player would never leave the ground.
   */
  dragMoved(rx, ry, cx, cy, spread, { x: ux, y: uy }, owner) {
    const { x, y } = this.moved ?? this.v;
    const most = this.body.mass() / this.dt / 2; // more would shake it
    this.force(rx, ry, -Math.min(most, cx) * (x - ux), -Math.min(most, cy) * (y - uy), owner);
    const turning = (cx + cy) * spread ** 2;
    this.#torque -= turning * this.spin;
    this.#k.tt += turning;
  }

  /** Note what a part has to bear, without pushing the body. */
  load(owner, rx, ry, fx, fy) {
    this.#share(owner, fx, fy, rx * fy - ry * fx);
  }

  #share(owner, fx, fy, torque) {
    let load = this.#loads.get(owner);
    if (!load) this.#loads.set(owner, (load = { fx: 0, fy: 0, torque: 0 }));
    load.fx += fx;
    load.fy += fy;
    load.torque += torque;
  }

  /** Change the body's speed. Returns the force on each part of it, about the body's origin. */
  apply(dt) {
    if (!this.#fx && !this.#fy && !this.#torque) return this.#loads;
    const { body } = this;
    const k = this.#k;
    const m = body.mass();
    const change = solve3(
      m + dt * k.xx, dt * k.xy, dt * k.xt, m + dt * k.yy, dt * k.yt, body.principalInertia() + dt * k.tt,
      dt * this.#fx, dt * this.#fy, dt * this.#torque,
    );
    for (const { rx, ry, nx, ny, c, speed, turn, owner } of this.#drags) {
      const f = -c * (speed + change[0] * nx + change[1] * ny + change[2] * turn);
      this.load(owner, rx, ry, f * nx, f * ny);
    }
    body.setLinvel({ x: this.v.x + change[0], y: this.v.y + change[1] }, true);
    body.setAngvel(this.spin + change[2], true);
    return this.#loads;
  }
}

/** Solve a symmetric 3 by 3 system: [a b c; b d e; c e f] x = (p, q, r). */
function solve3(a, b, c, d, e, f, p, q, r) {
  const A = d * f - e * e;
  const B = c * e - b * f;
  const C = b * e - c * d;
  const det = a * A + b * B + c * C;
  return [
    (A * p + B * q + C * r) / det,
    (B * p + (a * f - c * c) * q + (b * c - a * e) * r) / det,
    (C * p + (b * c - a * e) * q + (a * d - b * b) * r) / det,
  ];
}
