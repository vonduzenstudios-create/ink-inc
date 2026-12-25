import { spookArt } from '../art/spookArt.js';
import { BODY } from '../player/tuning.js';
import { blast } from '../fire/blast.js';
import { emit } from './events.js';

/*
 * What haunts a level: `spooks: [{ kind, x, y, ... }]`, with (x, y) its middle. The kinds are ghost, bat, spider and monster.
 * They fly through everything, nothing drawn stops them, and touching one is deadly. How one behaves comes from what else it has:
 *
 *   path: [[x, y], ...], speed   goes back and forth between (x, y) and the end of the path, or round and round with `loop: true`.
 *                                `phase` from 0 to 1 is where it starts
 *   shy: true, speed             comes for the player while they look the other way, and hides its face when they look at it
 *   hunts: true, speed           comes for the player whichever way they look. With `from` it first waits until they are past that x
 *   path, speed, from            a monster that waits until the player is past x = `from`. Then it follows the path, always close
 *                                behind them, throws what is loose out of its way and eats what is drawn
 *
 * Those that come for the player do so within `wakes` metres and, with `room: [left, bottom, right, top]`, only while they are in there. They go home if they are lost. Light holds them off: they don't go near
 * anything that burns, unless they are `bold`. `r` is how large one is, and `hang` how high up a spider's thread is tied.
 */
const SIZE = { ghost: 0.62, bat: 0.42, spider: 0.55, monster: 2.6 };
const TOUCH = 0.62; // share of its size that is deadly to touch
const TICK = 6; // steps for which it keeps its speed, which is in whole centimetres a step, so that replays stay small
const WAKES = 13;
const LOSES = 1.5; // times that, until it gives up
export const GLOW = 2.7; // metres around a flame that it doesn't come near
const CLOSE = 5; // metres behind the player at which a monster slows down a little,
const FAR = 11; // and at which it hurries
const SAME_FLOOR = 4; // metres up or down in which it notices them
const LEAD = 9; // metres that the player gets when they start over in the middle of the chase
const BITE = 12; // steps between two bites
const THROW = 0.4; // like the bang of a firecracker of this size
const AT_EASE = 0.6; // seconds that a player who came back is left alone by those who hunt

export class Spook {
  constructor(spec, { RAPIER, world, physics }) {
    const { kind = 'ghost', x, y, r = SIZE[kind], path = null, speed = 3, from = null, loop = false, phase = 0, shy = false, hunts = false, wakes = WAKES, room = null, bold = false } = spec;
    Object.assign(this, { kind, r, speed, from, loop, phase, shy, hunts, wakes, room, bold, physics });
    this.home = { x, y };
    this.way = path && measure([[x, y], ...path, ...(loop ? [[x, y]] : [])]);
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y));
    this.art = spookArt(spec.kind ?? 'ghost', r, spec);
    physics.track(this.body, this.art.group);
    this.reset();
  }

  get isMonster() {
    return this.way !== null && this.from !== null;
  }

  /** Where it will be in a while, seen from where it is. */
  #goal(seconds, { at, facing, lights }) {
    const { x, y } = this.at;
    if (this.isMonster) {
      if (at && at.x > this.begins && Math.abs(at.y - y) < SAME_FLOOR) this.awake = true;
      if (!this.awake) return this.at;
      const gap = at ? at.x - x : CLOSE;
      this.gone = Math.min(this.way.length, this.gone + this.speed * seconds * (gap > FAR ? 1.5 : gap < CLOSE ? 0.93 : 1));
      return this.way.at(this.gone);
    }
    if (this.way) {
      this.gone += this.speed * seconds;
      const { length } = this.way;
      const far = (this.gone + this.phase * length * (this.loop ? 1 : 2)) % (this.loop ? length : length * 2);
      return this.way.at(far > length ? length * 2 - far : far);
    }
    const far = at ? Math.hypot(at.x - x, at.y - y) : Infinity;
    const [left, bottom, right, top] = this.room ?? [-Infinity, -Infinity, Infinity, Infinity];
    const isInRoom = at !== null && at.x > left && at.x < right && at.y > bottom && at.y < top;
    this.awake = isInRoom && far < this.wakes * (this.awake ? LOSES : 1) && (this.awake || this.from === null || at.x > this.from);
    const isSeen = this.shy && this.awake && (x - at.x) * facing > 0;
    const goal = isSeen ? this.at : this.awake ? { x: at.x, y: at.y + 0.1 } : this.home;
    const long = Math.hypot(goal.x - x, goal.y - y);
    const share = Math.min(1, (this.speed * (this.awake ? 1 : 0.6) * seconds) / (long || 1));
    const next = { x: x + (goal.x - x) * share, y: y + (goal.y - y) * share };
    if (!this.bold) {
      for (const light of lights) {
        const [dx, dy] = [next.x - light.x, next.y - light.y];
        const away = Math.hypot(dx, dy) || 1;
        if (away < GLOW) Object.assign(next, { x: light.x + (dx / away) * GLOW, y: light.y + (dy / away) * GLOW });
      }
      // Pushed out of the light no faster than it can fly.
      const jump = Math.hypot(next.x - x, next.y - y);
      const most = Math.max(this.speed, 4) * seconds;
      if (jump > most) Object.assign(next, { x: x + ((next.x - x) * most) / jump, y: y + ((next.y - y) * most) / jump });
    }
    return next;
  }

  move(dt, player) {
    if (this.steps++ % TICK === 0) {
      const goal = this.#goal(TICK * dt, player);
      this.velocity = { x: Math.round(((goal.x - this.at.x) * 100) / TICK) / 100, y: Math.round(((goal.y - this.at.y) * 100) / TICK) / 100 };
    }
    if (!this.velocity.x && !this.velocity.y) return;
    this.at = { x: this.at.x + this.velocity.x, y: this.at.y + this.velocity.y };
    this.body.setNextKinematicTranslation(this.at);
  }

  /** Whether it touches the player's box: { x, y, halfWidth, halfHeight }. */
  touches({ x, y, halfWidth = BODY.halfWidth, halfHeight = BODY.halfHeight }) {
    const dx = Math.max(0, Math.abs(x - this.at.x) - halfWidth);
    const dy = Math.max(0, Math.abs(y - this.at.y) - halfHeight);
    return Math.hypot(dx, dy) < this.r * TOUCH;
  }

  reset(player = null) {
    this.steps = this.gone = 0;
    this.velocity = { x: 0, y: 0 };
    this.awake = false;
    this.begins = this.from;
    if (player && this.isMonster && player.x > this.from && Math.abs(player.y - this.home.y) < SAME_FLOOR) {
      this.gone = Math.max(0, this.way.reach(player.x) - LEAD);
      this.begins = player.x + 0.4;
    }
    this.at = this.isMonster ? this.way.at(this.gone) : { ...this.home };
    this.at = { x: Math.round(this.at.x * 100) / 100, y: Math.round(this.at.y * 100) / 100 };
    this.physics.place(this.body, this.at);
  }
}

/** A path that can be asked for the place some metres along it. */
function measure(points) {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  const length = lengths.reduce((a, b) => a + b, 0);
  const at = (far) => {
    let left = Math.max(0, Math.min(length, far));
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
    const t = lengths[i] ? left / lengths[i] : 0;
    const [[ax, ay], [bx, by]] = [points[i], points[i + 1]];
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
  };
  /** How far along it is when it first gets to some x. */
  const reach = (x) => {
    for (let far = 0; far < length; far += 0.25) if (at(far).x >= x) return far;
    return length;
  };
  return { length, at, reach };
}

/** Everything that haunts a level. */
export class Spooks {
  #rest = 0;

  constructor(specs, kit) {
    this.list = specs.map((spec) => new Spook(spec, kit));
    /** For the level's list of what moves, which replays save. Nothing can touch them. */
    this.movers = this.list.map(({ body, art }) => ({ body, outline: [], art: art.group, spook: true }));
    this.scenery = this.list.flatMap(({ art }) => (art.still ? [art.still] : []));
  }

  /**
   * Call before each physics step.
   * @param motor the player's, or null while there is none
   * @param hasBegun false until the player does something
   * @param lights where something burns, as [{ x, y }]
   * @param eat takes what is drawn off the page along some paths, and things is all that is loose
   */
  fixedUpdate(dt, motor, { hasBegun, lights, eat, things }) {
    if (!this.list.length) return;
    this.#rest = Math.max(0, this.#rest - dt);
    const isFair = motor && hasBegun && !this.#rest;
    const { x, y } = motor?.box ?? {};
    const player = { at: isFair ? { x, y } : null, facing: motor?.facing ?? 1, lights };
    for (const spook of this.list) {
      const before = spook.at;
      spook.move(dt, player);
      if (!spook.isMonster || spook.steps % BITE || spook.at === before) continue;
      eat([[{ x: before.x - 0.5, y: before.y }, { ...spook.at }]], spook.r * 1.7);
      blast(spook.at, THROW * spook.r ** 0.5, things());
    }
  }

  /** Whether one of them has got the player. */
  touches(box) {
    return this.#rest === 0 && this.list.some((spook) => spook.touches(box));
  }

  /** They all go home, and give a player who starts over a moment. */
  reset(player = null) {
    this.#rest = player ? AT_EASE : 0;
    for (const spook of this.list) spook.reset(player);
  }

  /** Draw them. How they look comes from how their artwork moves, because replays only have that. */
  render(dt, player) {
    this.list.forEach(({ art, r, isMonster, way, home }) => {
      const { x, y } = art.group.position;
      const went = art.last ? Math.hypot(x - art.last.x, y - art.last.y) : 0;
      if (dt > 0) {
        const vx = (x - (art.last?.x ?? x)) / dt;
        const isMoving = went > 0.002;
        art.stirs = isMoving ? 0 : (art.stirs ?? 0) + dt;
        const near = Math.hypot(player.x - x, player.y - y);
        const isAwake = art.stirs < 0.15 && Math.abs(vx) < 40;
        if (isAwake && !art.isAwake && near < 14 && (isMonster || !way)) emit('sound', { name: isMonster ? 'roar' : 'boo', x, y, rate: 0.9 + 0.2 * Math.abs(Math.sin(x)) });
        art.isAwake = isAwake;
        if (isMonster && isAwake) {
          art.stomps = (art.stomps ?? 0) + dt;
          if (art.stomps > 0.42) {
            art.stomps = 0;
            emit('sound', { name: 'stomp', x, y, gain: Math.min(1, 9 / (near + 2)) });
          }
        }
        art.render(dt, { vx: Math.abs(vx) < 40 ? vx : 0, isAwake, isHome: Math.hypot(home.x - x, home.y - y) < 0.3, player: { x: player.x - x, y: player.y - y }, r });
      }
      art.last = { x, y };
    });
  }
}
