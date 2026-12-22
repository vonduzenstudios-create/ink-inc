import { Animator } from '../player/animator.js';
import { Player } from '../player/player.js';
import { BODY } from '../player/tuning.js';
import { EVENTS, FOOT_REACH, FRAME_RATE, unpackPose } from './format.js';

const VELOCITY_SPAN = 2; // frames to each side, which evens out the rounding of saved places
const FAR = 200; // centimetres in one frame: the player was moved, and didn't run there

/** Stands in for the player's motor. It has what the animation looks at, and moves nothing. */
class Puppet {
  body = { translation: () => this.position };
  world = { removeRigidBody() {} };
  position = { x: 0, y: 0 };
  velocity = { x: 0, y: 0 };
  ledge = { point: { x: 0, y: 0 } };
  events = [];
  climbProgress = 0;
  crouching = false;
  surfaceSpeed = 0;
  rope = null;
  hold = null;
}

/** The player in a replay: the same figure and animation, led by saved places. */
export class Ghost extends Player {
  constructor({ run, scene }) {
    super({ scene, spawn: run.level.spawn, input: {}, motor: new Puppet() });
    this.run = run;
    this.pose(0);
  }

  get gone() {
    return this.motor.state === 'gone';
  }

  /** Take the pose of a frame, which can lie between two. */
  pose(at) {
    const { player, frames } = this.run;
    const i = Math.min(Math.floor(at), frames - 1);
    const next = Math.min(i + 1, frames - 1);
    const moved = Math.hypot(player.x[next] - player.x[i], player.y[next] - player.y[i]) > FAR;
    const mix = (track) => (moved ? track[i] : track[i] + (track[next] - track[i]) * (at - i));
    const { motor } = this;
    const { x, y } = motor.position;
    Object.assign(motor, unpackPose(player.pose[i]));
    motor.position = { x: mix(player.x) / 100, y: mix(player.y) / 100 };
    motor.ledge = { point: { x: motor.position.x + mix(player.ledgeX) / 100, y: motor.position.y + mix(player.ledgeY) / 100 } };
    motor.rope = ['rope', 'cross'].includes(motor.state)
      ? { point: motor.ledge.point, s: mix(player.climb) / 100, lean: mix(player.speed) / 100 }
      : null;
    const hold = { x: player.ledgeX[i] / 100, y: player.ledgeY[i] / 100 };
    motor.hold = motor.pushing && hold.x ? hold : null; // it is 0 against a wall, and in older runs
    motor.climbProgress = player.climb[i] / 100;
    motor.headroom = player.climb[i] / 100;
    motor.surfaceSpeed = motor.rope ? 0 : mix(player.speed) / 10;
    motor.velocity = this.#velocityAt(i);
    this.ground = [mix(player.left) / 100, mix(player.right) / 100];
    this.previous = motor.position;
    return { x, y };
  }

  /** Move on to a frame, `dt` seconds of game time after the last one. */
  advance(at, dt) {
    const wasGone = this.gone;
    const from = this.pose(at);
    if (this.gone && !wasGone) {
      this.puffs.burst(from.x, from.y - BODY.halfHeight + 0.5, 1.2);
      this.puffs.burst(from.x, from.y - BODY.halfHeight + 1, 0.8);
    }
    this.clock += dt;
    this.render(1);
  }

  /** Go straight to a frame, without playing what comes before it. */
  jumpTo(at) {
    this.animator = new Animator();
    this.motor.events = [];
    this.puffs.items = [];
    this.pose(at);
    this.clock += 1e-3;
    this.render(1);
  }

  /** Play something that happened, such as a landing. */
  handle(type, a, b) {
    const name = EVENTS[type];
    this.motor.events.push({ type: name, speed: a / 100, side: Math.sign(a), vx: b / 100 });
  }

  groundAt(feet, x) {
    const [left, right] = this.ground;
    const rise = (right - left) / (2 * FOOT_REACH);
    return { height: (left + right) / 2 + rise * x, slope: Math.atan(rise) };
  }

  #velocityAt(i) {
    const { x, y } = this.run.player;
    const a = Math.max(0, i - VELOCITY_SPAN);
    const b = Math.min(x.length - 1, i + VELOCITY_SPAN);
    const dx = x[b] - x[a];
    const dy = y[b] - y[a];
    if (b === a || Math.hypot(dx, dy) > FAR) return { x: 0, y: 0 };
    const perSecond = FRAME_RATE / (b - a) / 100;
    return { x: dx * perSecond, y: dy * perSecond };
  }
}
