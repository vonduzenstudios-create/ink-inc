import { BODY, MOVE } from './tuning.js';
import { airborne, choke, climb, crossing, crouch, crouchStride, crouchWalk, hang, idle, mix, onRope, push, run, skid, slide, smooth, strideLength, tuck, wallSlide } from './poses.js';

const TURN_TIME = 0.1;
const BLEND_TIME = { ground: 0.1, air: 0.13, wall: 0.12, hang: 0.12, climb: 0.1, rope: 0.12, cross: 0.12, skid: 0.08, push: 0.16, crouch: 0.11, slide: 0.1, tuck: 0.1 };
const CROUCHED = new Set(['crouch', 'slide', 'tuck']);
const ROOM_TO_CROUCH = 1.2; // metres. With less above them, crouched players hunch

/** Clips in which the hands hold on to something, so they stay where they are. */
const HOLDING = new Set(['hang', 'climb', 'wall', 'push', 'rope', 'cross']);

/** A damped spring, for motion that overshoots and settles. */
class Spring {
  constructor(stiffness, damping) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.value = 0;
    this.speed = 0;
  }

  update(target, dt) {
    // Small steps keep it stable when a frame takes long.
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      this.speed += ((target - this.value) * this.stiffness - this.speed * this.damping) * step;
      this.value += this.speed * step;
    }
    return this.value;
  }
}

/**
 * Turns the motor's state into a pose each frame. When the state changes, the
 * difference between the old and new pose fades out, so nothing ever snaps and
 * the new motion starts at once.
 */
export class Animator {
  constructor() {
    this.time = 0;
    this.phase = 0;
    this.turn = 1;
    this.stillTime = 0;
    this.clip = 'air';
    this.clipTime = 0;
    this.shown = null;
    this.offset = null;
    this.wallKick = 0;
    this.need = 0; // how badly they want air, from 0 to 1
    this.squash = new Spring(330, 21);
    this.tilt = new Spring(190, 17);
    this.sway = new Spring(42, 3.2);
    this.head = new Spring(260, 15);
    this.hunch = 0; // how far a low ceiling presses them down while crouched
    this.low = 0; // 1 while crouched, for what the springs may do
    this.groundNear = 0;
    this.groundFar = 0;
    this.lastVelocity = { x: 0, y: 0 };
  }

  handle(event) {
    if (event.type === 'land') this.squash.speed = -Math.min(event.speed * 0.26, 3.6);
    if (event.type === 'bounce') this.squash.speed = -Math.min(event.speed * 0.2, 3.2);
    if (event.type === 'jump') this.squash.speed = 1.4;
    if (event.type === 'wallJump') this.wallKick = 1;
    if (event.type === 'grab') {
      this.sway.speed = -Math.min(Math.abs(event.vx) * 0.45 + event.speed * 0.12, 3.6);
      this.squash.speed = -Math.min(event.speed * 0.1, 1);
    }
  }

  /**
   * `groundAt(x)` gives the ground's height and slope at a point ahead of the
   * figure, relative to its feet, or null. `root` is the drawn feet position.
   */
  update(dt, motor, root, groundAt) {
    this.time += dt;
    this.clipTime += dt;
    this.wallKick = Math.max(0, this.wallKick - dt * 5);
    const { facing, velocity } = motor;
    const change = (2 * dt) / TURN_TIME;
    this.turn = this.turn < facing ? Math.min(this.turn + change, facing) : Math.max(this.turn - change, facing);

    const speed = motor.surfaceSpeed * facing;
    const target = this.pose(dt, motor, root, speed);

    // Springs layered on top: weight, momentum, and the head lagging behind.
    if (dt > 0) {
      const ax = ((velocity.x - this.lastVelocity.x) / dt) * facing;
      const onFeet = motor.state === 'ground';
      this.tilt.update(onFeet ? Math.max(-0.22, Math.min(0.2, ax * 0.0035)) : 0, dt);
      this.head.update(Math.max(-0.25, Math.min(0.25, -ax * 0.003)), dt);
      this.squash.update(0, dt);
      this.sway.update(0, dt);
      this.lastVelocity = { ...velocity };
    }

    let pose = target;
    if (this.offset) {
      const fade = 1 - smooth(this.clipTime / (BLEND_TIME[this.clip] ?? 0.12));
      if (fade <= 0) this.offset = null;
      else {
        pose = { ...target };
        for (const key in pose) pose[key] += this.offset[key] * fade;
      }
    }
    this.shown = pose;
    // Hands that hold on to something stay there.
    const need = HOLDING.has(this.clip) ? 0 : smooth((0.8 - motor.breath) / 0.7);
    this.need += (need - this.need) * (1 - Math.exp(-dt * 9));
    return choke(this.layer(pose, motor, dt, groundAt), this.need < 0.01 ? 0 : this.need, this.time);
  }

  pose(dt, motor, root, speed) {
    const { state, velocity } = motor;
    let clip = state;
    if (motor.crouching) {
      const room = (ROOM_TO_CROUCH - motor.headroom) / (ROOM_TO_CROUCH - BODY.crouchHeight);
      this.hunch += (Math.min(1, Math.max(0, room)) - this.hunch) * (1 - Math.exp(-22 * dt));
    }
    this.low += ((motor.crouching ? 1 : 0) - this.low) * (1 - Math.exp(-20 * dt));
    const fast = Math.abs(speed) > MOVE.crouchSpeed * (this.clip === 'slide' ? 1.1 : 1.4);
    if (motor.crouching && state === 'ground') clip = fast ? 'slide' : 'crouch';
    else if (motor.crouching && state === 'air') clip = 'tuck';
    else if (state === 'ground' && motor.skidding && speed < -1.2) clip = 'skid';
    else if (state === 'ground' && motor.pushing) clip = 'push';

    const pace = Math.abs(speed);
    if (state === 'ground') {
      this.phase += (speed * dt) / (clip === 'crouch' ? crouchStride : strideLength(clip === 'push' ? pace * 0.7 : pace));
      this.stillTime = pace < 0.1 ? this.stillTime + dt : 0;
    } else this.stillTime = 0;

    let target;
    if (clip === 'crouch') target = mix(crouch(this.time, this.stillTime, this.hunch), crouchWalk(this.phase, this.hunch), smooth((pace - 0.1) / 0.9));
    else if (clip === 'slide') target = slide(this.time, this.hunch);
    else if (clip === 'tuck') target = tuck(Math.max(-1, Math.min(1, velocity.y / MOVE.jumpSpeed)), this.time);
    else if (clip === 'skid') target = skid(Math.min(1, pace / 4));
    else if (clip === 'push') {
      const hands = motor.hold && { x: motor.hold.x * motor.facing, y: motor.hold.y + BODY.halfHeight };
      target = push(this.phase, pace, Math.min(1, this.clip === 'push' ? this.clipTime / 0.25 : 0), hands ?? undefined);
    } else if (clip === 'ground') {
      target = mix(idle(this.time, this.stillTime), run(this.phase, pace), smooth((pace - 0.15) / 1.6));
    } else if (clip === 'wall') target = wallSlide(this.time, -velocity.y);
    else if (clip === 'hang' || clip === 'climb') {
      const { point } = motor.ledge;
      const ledge = { x: (point.x - root.x) * motor.facing, y: point.y - root.y };
      target = clip === 'hang' ? hang(ledge, this.sway.value, this.time) : climb(motor.climbProgress, ledge);
      // Up into a gap that is too low to stand in.
      if (motor.crouching) target = mix(target, crouch(this.time, 0, this.hunch), smooth((motor.climbProgress - 0.4) / 0.5));
    } else if (clip === 'rope' || clip === 'cross') {
      const { point, s, lean } = motor.rope;
      const at = { x: (point.x - root.x) * motor.facing, y: point.y - root.y };
      target = clip === 'rope' ? onRope(at, s, lean * motor.facing) : crossing(at, s, lean * motor.facing, this.time);
    } else target = airborne(Math.max(-1, Math.min(1, velocity.y / MOVE.jumpSpeed)), this.time, this.wallKick);

    if (clip !== this.clip) {
      // Ducking down goes a little too deep and comes back, and getting up stretches.
      const [was, is] = [CROUCHED.has(this.clip), CROUCHED.has(clip)];
      if (is && !was && clip !== 'tuck') this.squash.speed -= 1.3;
      if (was && clip === 'ground') this.squash.speed = 1.1;
      if (this.shown) {
        this.offset = {};
        for (const key in target) this.offset[key] = this.shown[key] - target[key];
      }
      this.clip = clip;
      this.clipTime = 0;
    }
    return target;
  }

  layer(base, motor, dt, groundAt) {
    const pose = { ...base };
    // Crouched, there is little left to give.
    const squash = Math.max(-0.38, Math.min(0.06, this.squash.value)) * (1 - this.low * (0.6 + this.hunch * 0.3));
    const planted = motor.state === 'ground';
    pose.hipY += planted ? squash : squash * 0.3;
    pose.lean += this.tilt.value - squash * 1.1;
    pose.nod += this.head.value + squash * 0.8;
    const drop = squash * 1.15;
    if (!HOLDING.has(this.clip)) {
      pose.nearHandY += drop;
      pose.farHandY += drop;
      pose.nearHandX += squash * 0.5;
      pose.farHandX -= squash * 0.9;
    }

    // Plant each foot on the real ground, and sink the hips to the lower one.
    const near = planted ? groundAt(pose.nearFootX * this.turn) : null;
    const far = planted ? groundAt(pose.farFootX * this.turn) : null;
    const follow = 1 - Math.exp(-dt * 26);
    this.groundNear += ((near?.height ?? 0) - this.groundNear) * follow;
    this.groundFar += ((far?.height ?? 0) - this.groundFar) * follow;
    pose.nearFootY += this.groundNear;
    pose.farFootY += this.groundFar;
    pose.nearFootA += (near?.slope ?? 0) * motor.facing;
    pose.farFootA += (far?.slope ?? 0) * motor.facing;
    const sink = Math.min(this.groundNear, this.groundFar, 0) * 0.85 + Math.max(0, Math.min(this.groundNear, this.groundFar));
    pose.hipY += sink;
    if (planted && this.clip !== 'push') {
      pose.nearHandY += sink;
      pose.farHandY += sink;
    }
    return pose;
  }
}
