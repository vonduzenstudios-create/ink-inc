import { BONES } from './poses.js';
import { BODY, MOVE, PUSH, SWIM } from './tuning.js';
import { EARTH, inward, outward } from '../core/gravity.js';
import { ICY } from '../core/slippery.js';
import { Senses } from './senses.js';

const approach = (value, target, amount) =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const MAX_KICK = 0.6; // metres per second that one step can push back on loose ground
const TURNS = 9; // radians per second that they can turn to where down is
const SIDEWAYS = 0.3; // cosine of how far they are turned at which left and right swap for them
const still = { x: 0, y: 0 };

/** Velocity of a body at a world point. Fixed ground has none. */
function velocityAt(body, point) {
  if (!body || body.isFixed()) return still;
  const v = body.linvel();
  const w = body.angvel();
  const c = body.worldCom();
  return { x: v.x - w * (point.y - c.y), y: v.y + w * (point.x - c.x) };
}

function toLocal(body, point) {
  if (!body) return point; // a collider placed straight in the world
  const p = body.translation();
  const a = -body.rotation();
  const x = point.x - p.x;
  const y = point.y - p.y;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}

function toWorld(body, local) {
  if (!body) return local;
  const p = body.translation();
  const a = body.rotation();
  return {
    x: p.x + local.x * Math.cos(a) - local.y * Math.sin(a),
    y: p.y + local.x * Math.sin(a) + local.y * Math.cos(a),
  };
}

const WEDGED = { speed: 0.4, time: 0.15 }; // metres per second and seconds in the air until it counts as being stuck

/**
 * The movement rules. The body is an ordinary dynamic one, so ink objects and
 * the player push, carry and weigh on each other through the solver. Each step
 * reads back the velocity the solver left, applies the rules, and sets it again.
 *
 * States: ground, air, wall (sliding), hang, climb, rope (on one that hangs), cross (under one
 * that is tied at both ends). On the ground and in the air they can also be crouched. The body then
 * gets lower but keeps its feet and its position, which stays where the middle of a standing one is.
 *
 * Where things fall another way than down the page, the player turns, by `turn` radians. Everything in here is
 * as they see it, so up is always up for them: places, speeds and directions are turned around the origin of the
 * page. toPage() and toOwn() go from one to the other. The body itself is on the page.
 */
export class Motor {
  constructor({ RAPIER, world, spawn, isAfloat = () => false, findRope = () => null, isUnderWater = () => false, gravity = null }) {
    this.findRope = findRope; // looks for a rope near the hands, see Cords.within
    this.isAfloat = isAfloat; // tells whether water holds up a body
    this.isUnderWater = isUnderWater;
    this.diver = false; // whether they wear a diving helmet. The game sets it
    this.gravity = gravity; // of the level, see core/gravity.js. Without it things fall like the world says
    this.turn = 0;
    this.world = world;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y)
        .lockRotations()
        .setGravityScale(0) // gravity is part of the jump tuning
        .setCanSleep(false)
        .setCcdEnabled(true),
    );
    const r = BODY.cornerRadius;
    // One for standing and one for crouching, of which one is on. Changing the shape of a collider
    // instead makes Rapier lose the ground under it.
    this.colliders = [BODY.halfHeight * 2, BODY.crouchHeight].map((height) => world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(BODY.halfWidth - r, height / 2 - r, r)
        .setTranslation(0, height / 2 - BODY.halfHeight)
        .setMass(BODY.mass)
        .setFriction(0)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setRestitution(0)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min),
      this.body,
    ));
    this.senses = new Senses(RAPIER, world, this.body);
    this.reset(spawn);
  }

  reset(spawn) {
    this.body.setTranslation(spawn, true);
    this.body.setLinvel(still, true);
    this.turnTo(this.gravity?.isUneven ? this.#down(spawn) : 0);
    this.mirrored = false; // left and right swap while they are upside down
    this.askedX = 0;
    this.setCrouch(false);
    this.state = 'air';
    this.stateTime = 0;
    this.facing = 1;
    this.velocity = { x: 0, y: 0 };
    this.ground = null;
    this.carrier = null; // what is underfoot and its speed after the last step
    this.wall = null;
    this.ledge = null;
    this.grip = null; // where they hold a rope: { cord, s, offset, push, goal }
    this.rope = null; // how that looks: { point, s, lean }
    this.ropeCooldown = 0;
    this.band = null; // which way elastic throws them, while it does
    this.sinceBand = Infinity;
    this.heft = 1; // how much things weigh here, as a share of what they do on Earth
    this.jumpIsHeld = false;
    this.pushing = false;
    this.hold = null; // where their hands are on something loose, from the middle of the body
    this.stuckTime = 0; // how long that has hardly moved
    this.skidding = false;
    this.surfaceSpeed = 0; // along the ground, relative to it
    this.jumping = false; // rising from a jump that can still be cut short
    this.gliding = false; // on ice, or in the air since then
    this.swimming = false; // under water, with a diving helmet
    this.sinceGround = Infinity;
    this.sinceJumpPress = Infinity;
    this.sinceWall = Infinity;
    this.lastWallSide = 0;
    this.lastWallJump = null; // { side, x } of the wall last jumped from
    this.steerLock = 0;
    this.flung = 0; // seconds in which they can't stand on anything, because they are being shot out of it
    this.grabCooldown = 0;
    this.fallSpeed = 0;
    this.stepLift = 0; // how far the last step-up moved the body
    this.balloon = null; // the body whose gas they are in. The game sets it, and it is null everywhere else
    this.breath = 1; // the share that is left. See breathe() in player.js
    this.events = [];
    this.wedged = 0; // seconds that they have neither fallen nor stood
  }

  /** Something threw them: let go of everything and fly on as fast as the body moves. */
  fly() {
    if (this.grip) this.leaveRope();
    if (this.crouching) this.setCrouch(false);
    this.enter('air');
    this.velocity = { ...this.body.linvel() };
    Object.assign(this, { ground: null, carrier: null, wall: null, ledge: null, jumping: false, sinceGround: Infinity, sinceWall: Infinity, grabCooldown: MOVE.grabCooldown });
  }

  /** The way that they would stand at a place on the page, in radians. */
  #down(at) {
    const { x, y } = this.gravity.at(at);
    return Math.atan2(x, -y);
  }

  turnTo(turn) {
    this.turn = this.senses.turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.body.setRotation(this.turn, true);
  }

  /** A place, speed or direction of theirs, as it is on the page, */
  toPage(v) {
    return outward(v, this.turn);
  }

  /** and the other way round. */
  toOwn(v) {
    return inward(v, this.turn);
  }

  /** Turn their feet to where things fall. On something round, what they run at goes with them. */
  #orient(dt) {
    const goal = this.#down(this.body.translation());
    const off = Math.atan2(Math.sin(goal - this.turn), Math.cos(goal - this.turn));
    if (Math.abs(off) < 1e-6) return;
    const before = this.toOwn(this.body.linvel());
    this.turnTo(this.turn + clamp(off, -TURNS * dt, TURNS * dt));
    if (this.state !== 'air' && this.state !== 'wall') this.body.setLinvel(this.toPage(before), true);
  }

  /**
   * Right is right on the screen, also for someone who hangs upside down from a planet. While a key is held it
   * goes on the same way round, so that nobody turns back halfway around. A zone turns them in one go, so there a key
   * keeps its way on the screen, and up and down walk along the walls.
   */
  #steer(input) {
    const up = Math.cos(this.turn);
    const isUpright = Math.abs(up) > SIDEWAYS;
    const inZone = Boolean(this.gravity?.zoneAt(this.body.translation()));
    if (input.x !== this.askedX || inZone) {
      if (isUpright) this.mirrored = up < 0;
      this.askedX = input.x;
    }
    if (inZone && !isUpright && !input.x && input.up !== input.down && (this.state === 'ground' || this.state === 'air')) {
      return { ...input, x: Math.sign(Math.sin(this.turn)) * (input.up ? 1 : -1), up: false, down: false };
    }
    return this.mirrored && input.x ? { ...input, x: -input.x } : input;
  }

  /** Velocity of a body at a place of theirs. */
  speedAt(body, point) {
    return this.toOwn(velocityAt(body, this.toPage(point)));
  }

  /** Push a body at a place of theirs. */
  kick(body, impulse, point) {
    body.applyImpulseAtPoint(this.toPage(impulse), this.toPage(point), true);
  }

  /** Move to a place of theirs. */
  moveTo(place) {
    this.body.setTranslation(this.toPage(place), true);
  }

  setCrouch(crouched) {
    this.crouching = crouched;
    this.sliding = false; // on after crouching at a run
    this.headroom = BODY.crouchHeight; // how high the space is that they crouch in
    this.senses.crouch(crouched);
    this.colliders.forEach((collider, i) => collider.setEnabled(crouched === Boolean(i)));
  }

  /** The one that is on now. */
  get collider() {
    return this.colliders[Number(this.crouching)];
  }

  /** Where they breathe: the middle of the head. */
  get mouth() {
    const { x, y } = this.toOwn(this.body.translation());
    return this.toPage({ x, y: y + this.senses.lower * 2 + BODY.halfHeight - BONES.head });
  }

  /** Where their feet are on the page. */
  get feet() {
    const { x, y } = this.body.translation();
    const down = this.toPage({ x: 0, y: -BODY.halfHeight });
    return { x: x + down.x, y: y + down.y };
  }

  /** The space that the body takes up now, on the page. */
  get box() {
    const { x, y } = this.body.translation();
    const { lower } = this.senses;
    const up = this.toPage({ x: 0, y: lower });
    const [cos, sin] = [Math.abs(Math.cos(this.turn)), Math.abs(Math.sin(this.turn))];
    const [w, h] = [BODY.halfWidth, BODY.halfHeight + lower];
    return { x: x + up.x, y: y + up.y, halfWidth: w * cos + h * sin, halfHeight: h * cos + w * sin };
  }

  /**
   * Move up until clear of a line made of round dots, if that takes no more than a step up.
   * Returns how far the player moved, or 0 if there is no room or the line is too high.
   */
  stepOver(points, radius) {
    if (this.state === 'hang' || this.state === 'climb' || this.grip) return 0;
    const pos = this.toOwn(this.body.translation());
    const { lower } = this.senses;
    const halfHeight = BODY.halfHeight + lower;
    const near = points.map((p) => this.toOwn(p)).filter((p) => Math.abs(p.x - pos.x) < BODY.halfWidth + radius);
    const touches = (y) => near.some((p) =>
      Math.hypot(Math.max(0, Math.abs(p.x - pos.x) - BODY.halfWidth), Math.max(0, Math.abs(p.y - y - lower) - halfHeight)) < radius);
    if (!touches(pos.y)) return 0; // moved already, but the collider follows at the next step
    for (let lift = 0.02; lift <= MOVE.stepOverHeight; lift += 0.02) {
      const at = { x: pos.x, y: pos.y + lift };
      if (touches(at.y)) continue;
      at.y += 0.03; // they fall a little before the line is solid
      if (touches(at.y) || !this.senses.isFree(at)) return 0;
      this.moveTo(at);
      this.body.setLinvel(this.toPage({ x: this.toOwn(this.body.linvel()).x, y: 0 }), true);
      return at.y - pos.y;
    }
    return 0;
  }

  enter(state) {
    this.state = state;
    this.stateTime = 0;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  update(dt, input) {
    if (this.gravity?.isUneven) {
      this.#orient(dt);
      input = this.#steer(input);
    }
    this.heft = this.gravity ? this.weightSpeed(1) / EARTH : 1;
    const pos = this.toOwn(this.body.translation());
    const vel = this.toOwn(this.body.linvel());
    this.stateTime += dt;
    if (!this.balloon?.isValid()) this.balloon = null; // such as after something was drawn onto it
    this.sinceGround += dt;
    this.sinceWall += dt;
    this.sinceJumpPress = input.jumpPressed ? 0 : this.sinceJumpPress + dt;
    this.steerLock = Math.max(0, this.steerLock - dt);
    this.flung = Math.max(0, this.flung - dt);
    this.grabCooldown = Math.max(0, this.grabCooldown - dt);
    this.ropeCooldown = Math.max(0, this.ropeCooldown - dt);
    this.sinceBand += dt;
    this.jumpIsHeld = input.jumpHeld;
    this.stepLift = 0;
    this.pushing = false;
    this.hold = null;
    const wasSwimming = this.swimming;
    this.swimming = this.diver && this.isUnderWater(pos);
    if (this.swimming) this.lastWallJump = null;
    else if (wasSwimming && this.state !== 'ground' && vel.y > 0 && (input.jumpHeld || input.up)) {
      vel.y = MOVE.jumpSpeed * SWIM.leap;
      this.jumping = false;
    }
    if (!input.x) this.stuckTime = 0;

    if (this.state === 'hang') this.updateHang(dt, input, pos, vel);
    else if (this.state === 'climb') this.updateClimb(dt, pos, vel);
    else if (this.grip) this.updateRope(dt, input, pos, vel);
    else this.updateFree(dt, input, pos, vel);

    this.velocity = vel;
    this.body.setLinvel(this.toPage(vel), true);
  }

  updateFree(dt, input, pos, vel) {
    if (this.crouching && !input.down && this.senses.canStand(pos)) this.setCrouch(false);
    if (this.tryRope(input, pos, vel)) return;
    if (this.swimming && (input.jumpHeld || input.up)) this.pushOff();
    else this.senseGround(pos, vel);
    // Wedged between two things, such as an egg and the rim of its basket, they can still jump out.
    this.wedged = this.state !== 'ground' && Math.hypot(vel.x, vel.y) < WEDGED.speed ? this.wedged + dt : 0;
    if (this.wedged > WEDGED.time) this.sinceGround = 0;
    if (this.state === 'ground' && input.down && !this.crouching) this.setCrouch(true);
    if (this.crouching) {
      const ahead = this.facing * 0.4 + vel.x * 0.07;
      this.headroom = this.senses.headroom(pos, ahead, BODY.halfHeight * 2);
    }
    if (this.state === 'ground') this.moveOnGround(dt, input, pos, vel);
    else {
      const before = { ...vel };
      this.moveInAir(dt, input, pos, vel);
      this.pushBack(dt, before, vel);
    }
  }

  /**
   * In the air inside a balloon, whatever changes their speed pushes the balloon the other way, except
   * for their real weight. Otherwise they could pump it up into the sky by hopping.
   */
  pushBack(dt, before, vel) {
    const { down } = this;
    const x = (before.x - vel.x + down.x * this.weightSpeed(dt)) * BODY.mass;
    const y = (before.y - vel.y + down.y * this.weightSpeed(dt)) * BODY.mass;
    this.balloon?.applyImpulse(this.toPage({ x, y }), true);
  }

  /** How much of a jump's speed is theirs. The rest goes to the balloon they are in. */
  get leapShare() {
    const mass = this.balloon?.mass() ?? Infinity;
    return mass < Infinity ? mass / (mass + BODY.mass) : 1;
  }

  senseGround(pos, vel) {
    const wasGrounded = this.state === 'ground';
    const hit = this.senses.ground(pos, wasGrounded ? MOVE.stickDistance : 0);
    const under = hit ? this.speedAt(hit.body, hit.point) : still;
    // Speed away from the surface. Rising off it means a jump, not standing.
    const leaving = hit ? (vel.x - under.x) * hit.normal.x + (vel.y - under.y) * hit.normal.y : 0;
    // Something that threw the player up has stopped, such as a seesaw: fly, don't stick.
    const thrown = wasGrounded && hit?.body?.isDynamic() && vel.y > MOVE.throwSpeed && leaving > MOVE.throwSpeed / 2;
    const grounded = hit && !thrown && !this.flung && !(this.jumping && vel.y > under.y + 0.5) && (wasGrounded || leaving < 1);

    if (grounded) {
      this.ground = { ...hit, velocity: under };
      this.gliding = Boolean(hit.body?.isFixed()) && hit.collider.friction() <= ICY;
      this.sinceGround = 0;
      this.jumping = false;
      this.lastWallJump = null;
      this.steerLock = 0;
      this.wall = null;
      if (!wasGrounded) {
        this.enter('ground');
        this.emit('land', { speed: this.fallSpeed });
      }
      this.fallSpeed = 0;
    } else {
      this.ground = null;
      this.carrier = null;
      this.skidding = false;
      if (wasGrounded) this.enter('air');
      this.fallSpeed = Math.max(0, -vel.y);
    }
  }

  moveOnGround(dt, input, pos, vel) {
    const { normal, velocity: under, body } = this.ground;
    if (input.x) this.facing = input.x;

    // Work along the surface, relative to whatever is being stood on.
    const tangent = { x: normal.y, y: -normal.x };
    const before = (vel.x - under.x) * tangent.x + (vel.y - under.y) * tangent.y;
    this.surfaceSpeed = before;
    const carry = this.carry(tangent);

    let target = input.x * (this.crouching ? MOVE.crouchSpeed : this.swimming ? SWIM.walkSpeed : MOVE.runSpeed);
    let rate = MOVE.groundAccel;
    if (this.crouching) rate = this.crouchRate(before, input);
    else if (!input.x) rate = MOVE.groundBrake;
    else if (before * input.x < 0) {
      rate = MOVE.groundTurn;
      if (Math.abs(before) > 4 && !this.skidding) this.emit('skid');
    }
    if (this.gliding) rate = this.crouching || !input.x || Math.abs(before) > MOVE.runSpeed ? MOVE.iceBrake : before * input.x < 0 ? MOVE.iceTurn : MOVE.iceAccel;
    this.skidding = !this.crouching && input.x !== 0 && before * input.x < 0;

    if (input.x) {
      const obstacle = this.senses.wall(pos, input.x);
      const hold = this.crouching ? null : this.senses.hold(pos, input.x, tangent, PUSH.low + this.heave, this.partsOf(body));
      if (hold) {
        // Stay an arm's length behind it, and clear of what hangs over. It needs room to tip and turn.
        const speed = this.push(dt, hold, input.x, tangent);
        const room = Math.min(hold.distance - PUSH.armLength, hold.nearest - PUSH.gap) - BODY.halfWidth;
        const follow = clamp(speed + room * PUSH.follow, -2, Math.abs(target));
        target = input.x * follow;
        if (before * input.x > follow) rate = MOVE.groundTurn;
        if (body?.isDynamic()) rate = Math.min(rate, MAX_KICK / dt);
      } else {
        this.stuckTime = 0;
        if (obstacle?.body?.isDynamic()) rate = MOVE.pushAccel;
      }
      this.hold = hold?.hands ?? null;
      this.pushing = Boolean(obstacle || hold);
      const height = this.senses.step(pos, input.x, Math.abs(before) * dt + 0.03);
      if (height) {
        this.moveTo({ x: pos.x, y: pos.y + height + 0.005 });
        this.stepLift = height;
      }
    }

    // Leaning on part of a car while standing on it must not drive it along. The push
    // forward and the feet's push back only cancel out if the kick is never cut short.
    if (body?.isDynamic() && input.x && this.senses.blocked(pos, input.x)) rate = Math.min(rate, MAX_KICK / dt);

    const start = before + carry.change;
    let speed = approach(start, target, rate * dt);
    if (this.gliding) speed = clamp(speed + MOVE.iceGravity * this.heft * dt * (this.down.x * tangent.x + this.down.y * tangent.y), -MOVE.iceTopSpeed, MOVE.iceTopSpeed);
    this.standOn(dt, tangent, start, speed, carry, vel);
  }

  /** How fast a crouched player changes speed. One who was running slides on for a bit. */
  crouchRate(before, input) {
    const pace = Math.abs(before);
    if (pace > MOVE.crouchSpeed * 1.3) this.sliding = true;
    else if (pace < (input.x ? MOVE.crouchSpeed + 0.1 : 0.3)) this.sliding = false;
    if (this.sliding) return before * input.x < 0 ? MOVE.crouchSlideTurn : MOVE.crouchSlide;
    return input.x ? MOVE.crouchAccel : MOVE.groundBrake;
  }

  /** A body and all that is joined to it, such as a car with its wheels. */
  partsOf(body) {
    const parts = new Set();
    if (!body?.isDynamic()) return parts;
    const joints = this.world.impulseJoints;
    const add = (part) => {
      if (!part.isDynamic() || parts.has(part.handle)) return;
      parts.add(part.handle);
      const found = [];
      joints.forEachJointHandleAttachedToRigidBody(part.handle, (handle) => found.push(joints.get(handle)));
      for (const joint of found) { add(joint.body1()); add(joint.body2()); }
    };
    add(body);
    return parts;
  }

  /** How far the hands went up from low down, because what they push is stuck. */
  get heave() {
    return clamp((this.stuckTime - PUSH.patience) * PUSH.heaveSpeed, 0, PUSH.high - PUSH.low);
  }

  /**
   * Push something loose with the hands, straight into its surface. The player's flat chest would
   * hold a crate upright on a slope, but at a single place low down it is free to tip onto it. Then
   * its side leans too, and the push goes up along the slope. It never goes up steeper than what the
   * thing rests on, or it would be thrown into the air. The feet push back on what is below.
   * Returns how fast the pushed place moves ahead along the ground, relative to it.
   */
  push(dt, { body, point, normal, flat }, side, tangent) {
    const { velocity: under, body: floor, point: feet } = this.ground;
    const v = this.speedAt(body, point);
    const speed = side * ((v.x - under.x) * tangent.x + (v.y - under.y) * tangent.y);
    this.stuckTime = Math.max(0, this.stuckTime + (speed < PUSH.stuckSpeed ? dt : -dt));

    // Angles are up from the way they walk.
    const rest = this.senses.restOf(body);
    const slope = rest ? Math.atan2(-rest.x * side, rest.y) : Math.atan2(tangent.y * side, tangent.x);
    const straight = Math.atan2(-normal.y, -normal.x * side);
    // Lifting needs firm ground. On a car it would let them turn its wheels.
    const lift = floor?.isDynamic() ? 0 : PUSH.lift * Math.min(1, this.heave / 0.4);
    const angle = Math.min(straight, slope) + lift;
    const way = { x: Math.cos(angle) * side, y: Math.sin(angle) };
    const along = v.x * way.x + v.y * way.y;
    const c = this.toOwn(body.worldCom());
    const arm = (point.x - c.x) * way.y - (point.y - c.y) * way.x;
    const inverse = 1 / body.mass() + arm ** 2 / body.principalInertia();
    const most = PUSH.force * dt * clamp(1 - along / PUSH.topSpeed, 0, 1);
    const kick = clamp((MOVE.runSpeed - along) / inverse, 0, most);
    this.kick(body, { x: way.x * kick, y: way.y * kick }, point);
    if (floor?.isDynamic()) this.kick(floor, { x: -way.x * kick, y: -way.y * kick }, feet);
    if (flat && rest && !this.heave) this.steady(dt, body, side, slope - straight);
    return speed;
  }

  /**
   * With a grip on a flat side, keep it from toppling over, and carry some of its weight. `lean` is
   * how far it still has to tip back toward them for that side to be square to what it rests on.
   */
  steady(dt, body, side, lean) {
    const { body: floor, point: feet } = this.ground;
    const back = side * body.angvel();
    const most = PUSH.tipping * Math.abs(lean);
    const wrong = back - clamp(back, lean > 0 ? 0 : -most, lean > 0 ? most : 0);
    const turn = -side * clamp(wrong * body.principalInertia(), -PUSH.steady * dt, PUSH.steady * dt);
    const lift = Math.min(PUSH.carry * dt, PUSH.carryShare * body.mass() * this.weightSpeed(dt));
    body.applyTorqueImpulse(turn, true);
    const { down } = this;
    body.applyImpulse(this.toPage({ x: -down.x * lift, y: -down.y * lift }), true);
    if (!floor?.isDynamic()) return;
    floor.applyTorqueImpulse(-turn, true);
    this.kick(floor, { x: down.x * lift, y: down.y * lift }, feet);
  }

  /**
   * When the thing underfoot speeds up, it takes the player along and is slowed by their weight
   * in return. Each gives way by its mass. Dragging the player along at full speed instead lets
   * them and a light car shake each other faster and faster.
   */
  carry(tangent) {
    const { body, point, velocity: under } = this.ground;
    const speed = under.x * tangent.x + under.y * tangent.y;
    const known = this.carrier?.body === body;
    const change = known && body?.isDynamic() ? speed - this.carrier.speed : 0;
    this.carrier = { body, speed };
    if (!change) return { change: 0, taken: 0 };
    const c = this.toOwn(body.worldCom());
    const arm = (point.x - c.x) * tangent.y - (point.y - c.y) * tangent.x;
    const inverse = 1 / body.mass() + arm ** 2 / body.principalInertia();
    const taken = change / (1 + BODY.mass * inverse);
    this.carrier.speed -= taken * BODY.mass * inverse; // slowed by the player, so not news next time
    return { change, taken };
  }

  /**
   * Move along the ground with the player's weight on it, going from one speed to another
   * relative to it. `carry` is what the ground's own change of speed did to the player.
   */
  standOn(dt, tangent, before, speed, carry, vel) {
    const { normal, velocity: under, body, distance, point } = this.ground;
    const weight = this.weightSpeed(dt);
    const { down } = this;
    // A steady push into the surface carries the part of the weight that it holds up.
    const press = -weight * (down.x * normal.x + down.y * normal.y);
    if (body?.isDynamic()) {
      // Feet push back on loose ground: running on a log makes it roll away. On a slope they
      // also hold on, which hands over the rest of the weight. Without that part a rider would
      // press a car into the hill without ever pulling it down.
      const kick = (clamp(before - speed, -MAX_KICK, MAX_KICK) - carry.taken + weight * (down.x * tangent.x + down.y * tangent.y)) * BODY.mass;
      this.kick(body, { x: tangent.x * kick, y: tangent.y * kick }, point);
    }

    // The extra pull closes the small gap that opens where the ground bends away.
    const gap = this.stepLift ? 0 : Math.max(0, distance - 0.01);
    const pull = press + Math.min((gap * normal.y) / dt, MOVE.stickSpeed);
    const along = speed + carry.taken - carry.change;
    const away = vel.x * normal.x + vel.y * normal.y; // speed off the surface before this step
    vel.x = under.x + tangent.x * along - normal.x * pull;
    vel.y = under.y + tangent.y * along - normal.y * pull;
    if (body?.isDynamic() && this.isAfloat(body)) {
      // Whatever draws the feet back to the ground, beyond their weight, draws the ground up as
      // much. Without that the player would press a boat far deeper than they weigh.
      // In a balloon the blow of landing goes down into it too.
      const inside = this.balloon?.handle === body.handle;
      const drawn = Math.max(inside ? -Infinity : 0, away - press - (vel.x * normal.x + vel.y * normal.y)) * BODY.mass;
      this.kick(body, { x: normal.x * drawn, y: normal.y * drawn }, point);
    }

    if (this.sinceJumpPress <= MOVE.jumpBuffer) this.jump(vel, under);
  }

  weightSpeed(dt) {
    const { x, y } = this.#pull;
    return Math.hypot(x, y) * dt;
  }

  /** How fast things fall where they are, as it is on the page. */
  get #pull() {
    return this.gravity?.isUneven ? this.gravity.at(this.body.translation()) : this.world.gravity;
  }

  /**
   * Which way their weight works on whatever they stand on or hold. On a tipped page that isn't
   * straight down the page, though they themselves run and jump on it as always.
   */
  get down() {
    const { x, y } = this.toOwn(this.#pull);
    const g = Math.hypot(x, y) || 1;
    return { x: x / g, y: y / g };
  }

  jump(vel, under = still) {
    if (this.crouching && this.senses.cast(this.senses.clear, this.toOwn(this.body.translation()), { x: 0, y: 1 }, MOVE.crouchHop)) return;
    if (this.balloon) {
      // Nothing else is there to push off from, so they and it go apart by their weights.
      const before = vel.y;
      vel.y = Math.max(0, under.y) + MOVE.jumpSpeed * this.leapShare;
      if (this.ground) this.balloon.applyImpulse(this.toPage({ x: 0, y: (before - vel.y) * BODY.mass }), true);
    } else vel.y = MOVE.jumpSpeed + Math.max(0, under.y);
    if (!this.balloon && this.ground?.body?.isDynamic()) {
      const kick = -MOVE.jumpSpeed * BODY.mass * 0.5;
      this.kick(this.ground.body, { x: 0, y: kick }, this.ground.point);
    }
    this.jumping = true;
    this.ground = null;
    this.carrier = null;
    this.sinceJumpPress = Infinity;
    this.sinceGround = Infinity;
    this.enter('air');
    this.emit('jump');
  }

  /** A diver swims up from the ground. */
  pushOff() {
    if (this.state === 'ground') {
      this.enter('air');
      this.emit('jump');
    }
    this.ground = this.carrier = null;
    this.skidding = false;
    this.sinceGround = this.sinceJumpPress = Infinity;
  }

  /** A diver swims: up while jump or up is held, down while down is, and otherwise they sink slowly. */
  swim(dt, input, pos, vel) {
    if (input.x) this.facing = input.x;
    vel.x = approach(vel.x, input.x * SWIM.speed, SWIM.accel * dt);
    const goal = input.jumpHeld || input.up ? SWIM.rises : input.down ? -SWIM.dives : -SWIM.sinks;
    vel.y = approach(vel.y, goal, SWIM.liftAccel * dt * (Math.abs(vel.y) > SWIM.dives ? 2 : 1));
    this.jumping = this.gliding = false;
    this.wall = null;
    if (this.state === 'wall') this.enter('air');
    this.fallSpeed = 0;
    this.tryGrab(input, pos, vel);
  }

  /** Something throws them, such as a cannon. With `steers` they can steer right away. */
  launch({ x, y }, { steers = false } = {}) {
    this.leaveRope();
    if (this.crouching && this.senses.canStand(this.body.translation())) this.setCrouch(false);
    this.ledge = this.wall = this.ground = this.carrier = null;
    this.jumping = false;
    this.gliding = !steers;
    this.steerLock = steers ? 0 : 0.35;
    this.flung = 0.15;
    this.grabCooldown = MOVE.grabCooldown;
    this.sinceJumpPress = Infinity;
    this.body.setLinvel({ x, y }, true);
    this.emit('jump');
  }

  moveInAir(dt, input, pos, vel) {
    if (this.swimming) {
      this.swim(dt, input, pos, vel);
      return;
    }
    // Steering
    if (!this.steerLock) {
      const target = input.x * MOVE.runSpeed;
      let rate = MOVE.airAccel;
      if (!input.x) rate = MOVE.airBrake;
      else if (vel.x * input.x < 0) rate = MOVE.airTurn;
      else if (Math.abs(vel.x) > MOVE.runSpeed) rate = MOVE.airBrake; // keep extra speed for a while
      if (this.gliding && vel.x * input.x >= 0 && (!input.x || Math.abs(vel.x) > MOVE.runSpeed)) rate = MOVE.glideBrake;
      // In the air they can't push anything loose harder than with their feet on the ground.
      if (input.x && this.senses.wall(pos, input.x)?.body?.isDynamic()) rate = Math.min(rate, MOVE.pushAccel);
      vel.x = approach(vel.x, target, rate * dt);
      if (input.x) this.facing = input.x;
    }

    // Gravity
    if (this.jumping && vel.y <= 0) this.jumping = false;
    if (this.jumping && !input.jumpHeld) {
      vel.y *= MOVE.jumpCut;
      this.jumping = false;
    }
    let gravity = MOVE.gravity * this.heft;
    if (Math.abs(vel.y) < MOVE.apexSpeed && input.jumpHeld) gravity *= MOVE.apexGravityScale;
    else if (vel.y < 0) gravity *= MOVE.fallGravityScale;
    vel.y = Math.max(vel.y - gravity * dt, -MOVE.maxFallSpeed);
    if (this.gravity?.holes.length) {
      const drawn = this.toOwn(this.gravity.drawAt(this.body.translation()));
      vel.x += drawn.x * dt;
      vel.y += drawn.y * dt;
    }

    // A jump pressed just after running off an edge still counts.
    if (this.sinceJumpPress <= MOVE.jumpBuffer && this.sinceGround <= MOVE.coyoteTime) {
      this.jump(vel);
      return;
    }

    // Elastic that is at rest under them can be jumped off. Otherwise it does the throwing.
    if (this.sinceJumpPress <= MOVE.jumpBuffer && this.sinceBand < 0.05) {
      const { x, y } = this.band;
      const leaving = vel.x * x + vel.y * y;
      const more = MOVE.jumpSpeed * MOVE.bandJump - Math.abs(leaving);
      if (Math.abs(leaving) < 3) {
        vel.x += x * more;
        vel.y += y * more;
        this.sinceJumpPress = Infinity;
        this.emit('jump');
      }
    }

    if (this.tryGrab(input, pos, vel)) return;
    this.moveOnWall(dt, input, pos, vel);
  }

  moveOnWall(dt, input, pos, vel) {
    if (this.crouching) return;
    const held = input.x ? this.senses.wall(pos, input.x) : null;
    const near = held ? null : this.senses.wall(pos, -1, 0.12) ? -1 : this.senses.wall(pos, 1, 0.12) ? 1 : 0;
    const side = held ? input.x : near;
    if (side) {
      this.sinceWall = 0;
      this.lastWallSide = side;
    }

    if (this.sinceJumpPress <= MOVE.jumpBuffer && this.sinceWall <= MOVE.wallCoyoteTime) {
      this.wallJump(pos, vel);
      return;
    }

    if (held && vel.y <= 0 && !this.steerLock) {
      if (this.state !== 'wall') this.enter('wall');
      this.wall = { side, body: held.body };
      this.facing = side;
      const limit = input.down ? MOVE.wallSlideFastSpeed : MOVE.wallSlideSpeed;
      const under = this.speedAt(held.body, held.point).y;
      if (vel.y < under - limit) vel.y = Math.min(vel.y + MOVE.wallSlideBrake * dt + MOVE.gravity * dt, under - limit);
      this.fallSpeed = Math.max(0, -vel.y);
    } else if (this.state === 'wall') {
      this.wall = null;
      this.enter('air');
    }
  }

  wallJump(pos, vel) {
    const side = this.lastWallSide;
    const last = this.lastWallJump;
    const repeat = last && last.side === side && Math.abs(last.x - pos.x) < 0.5;
    vel.x = -side * MOVE.wallJumpX * this.leapShare;
    vel.y = MOVE.wallJumpY * this.leapShare * (repeat ? MOVE.wallJumpRepeat : 1);
    this.lastWallJump = { side, x: pos.x };
    this.facing = -side;
    this.steerLock = MOVE.wallJumpLock;
    this.jumping = true;
    this.wall = null;
    this.sinceWall = Infinity;
    this.sinceJumpPress = Infinity;
    this.enter('air');
    this.emit('wallJump', { side });
  }

  tryGrab(input, pos, vel) {
    if (this.grabCooldown || vel.y > 1.5 || input.down || this.crouching) return false;
    const side = input.x || this.facing;
    if (input.x === 0 && vel.x * side < 0) return false;
    const ledge = this.senses.ledge(pos, side);
    if (!ledge) return false;
    // Too close to the floor to hang: just land.
    if (this.senses.ground(pos, 0.3)) return false;
    this.ledge = { body: ledge.body, side, local: toLocal(ledge.body, this.toPage(ledge.point)), point: ledge.point };
    this.facing = side;
    this.wall = null;
    this.jumping = false;
    this.lastWallJump = null;
    this.enter('hang');
    this.emit('grab', { speed: Math.max(0, -vel.y), vx: vel.x });
    this.holdLedge(1 / 60, pos, vel);
    return true;
  }

  /** Elastic pushes them this way. */
  onBand(way) {
    this.band = way;
    this.sinceBand = 0;
    this.jumping = false; // letting go of jump doesn't cut this short
    this.lastWallJump = null;
  }

  /** True if they push off from elastic, which makes it throw them higher. */
  get springing() {
    return this.jumpIsHeld;
  }

  /** Grab a rope that is within reach. In the air that happens by itself, on the ground up does it. */
  tryRope(input, pos, vel) {
    if (this.ropeCooldown || input.down || this.crouching || this.turn) return false;
    if (this.state === 'ground' ? !input.upPressed : vel.y > MOVE.ropeGrabSpeed && !input.up) return false;
    const { ropeReach, crossReach, ropeGrabX } = MOVE;
    const found = this.findRope({ x: pos.x, y: pos.y + ropeReach }, { x: ropeGrabX, up: crossReach - ropeReach, down: ropeReach });
    if (!found) return false;
    const { cord, s, point } = found;
    this.grip = { cord, s, offset: { x: pos.x - point.x, y: pos.y - point.y }, push: 0, goal: { x: pos.x, y: pos.y } };
    cord.takeOn(s, vel);
    this.rope = { point, s, lean: 0 };
    this.ground = this.carrier = this.wall = null;
    this.jumping = this.skidding = false;
    this.lastWallJump = null;
    this.surfaceSpeed = 0;
    this.enter(cord.crossable ? 'cross' : 'rope');
    this.emit('grab', { speed: Math.max(0, -vel.y), vx: vel.x });
    return true;
  }

  /** Climb, cross, swing or let go. The rope itself moves the player, see follow(). */
  updateRope(dt, input, pos, vel) {
    const { grip } = this;
    const { cord } = grip;
    if (cord.gone || (!cord.ties[0] && !cord.ties[1])) {
      this.leaveRope();
      return;
    }
    // A wall or the floor was in the way, and stops the rope too.
    const slip = { x: pos.x - grip.goal.x, y: pos.y - grip.goal.y };
    if (Math.hypot(slip.x, slip.y) > 0.01) cord.holdBack(grip.s, slip);

    if (this.sinceJumpPress <= MOVE.jumpBuffer && this.stateTime > 0.08) {
      const swing = cord.velocityAt(grip.s);
      this.leaveRope();
      Object.assign(vel, swing);
      if (input.down) return;
      vel.x += input.x * MOVE.ropeJumpX;
      vel.y = Math.max(0, vel.y * 0.6) + MOVE.jumpSpeed * (cord.tight ? MOVE.tightJump : MOVE.ropeJump);
      this.jumping = true;
      this.sinceJumpPress = Infinity;
      if (input.x) this.facing = input.x;
      this.emit('jump');
      return;
    }

    const state = cord.crossable ? 'cross' : 'rope';
    if (state !== this.state) this.enter(state);
    const along = cord.tangentAt(grip.s);
    const wish = Number(input.up) - Number(input.down);
    const sideways = cord.crossable && Math.abs(along.x) > 0.3;
    let climb = 0;
    if (input.x && sideways) climb = input.x * Math.sign(along.x) * MOVE.crossSpeed;
    else if (wish && Math.abs(along.y) > 0.3) {
      climb = wish * Math.sign(along.y) * (wish > 0 ? MOVE.ropeUpSpeed : MOVE.ropeDownSpeed);
    }
    grip.push = sideways ? 0 : input.x * MOVE.ropePump;
    if (input.x) this.facing = input.x;
    const ends = cord.ties.map((tie) => (tie ? 0.25 : 0.03));
    const s = grip.s + climb * dt;
    grip.s = clamp(s, ends[0], Math.max(ends[0], cord.length - ends[1]));
    const slidOff = (s < 0 && !cord.ties[0]) || (s > cord.length && !cord.ties[1]);
    const onFloor = input.down && this.stateTime > 0.15 && this.senses.ground(pos, 0.03);
    if (slidOff || onFloor) {
      Object.assign(vel, cord.velocityAt(grip.s));
      this.leaveRope();
      return;
    }
    if (input.x && this.stateTime > 0.15 && this.tryGrab(input, pos, vel)) this.grip = this.rope = null;
  }

  leaveRope() {
    this.grip = this.rope = null;
    this.ropeCooldown = MOVE.ropeCooldown;
    this.sinceGround = Infinity;
    this.enter('air');
  }

  /** The place on the rope that they hold is going to be here after this step. */
  follow(point, dt) {
    const { grip } = this;
    const pos = this.body.translation();
    const reach = this.state === 'cross' ? MOVE.crossReach : MOVE.ropeReach;
    const ease = 1 - Math.exp(-14 * dt);
    grip.offset.x -= grip.offset.x * ease;
    grip.offset.y += (-reach - grip.offset.y) * ease;
    const vel = {
      x: clamp((point.x + grip.offset.x - pos.x) / dt, -30, 30),
      y: clamp((point.y + grip.offset.y - pos.y) / dt, -30, 30),
    };
    grip.goal = { x: pos.x + vel.x * dt, y: pos.y + vel.y * dt };
    this.velocity = vel;
    this.body.setLinvel(vel, true);

    // The body hangs in line with the rope above it, or trails behind when crossing.
    let lean = clamp(vel.x * 0.05, -0.35, 0.35);
    if (this.state === 'rope') {
      const { x, y } = grip.cord.tangentAt(grip.s);
      const up = -grip.cord.down;
      lean = clamp(Math.atan2(x * up, y * up), -1.3, 1.3);
    }
    lean = this.rope.lean + (lean - this.rope.lean) * (1 - Math.exp(-12 * dt));
    this.rope = { point, s: grip.s, lean };
  }

  /** Follow the ledge, which may be part of something that moves. */
  holdLedge(dt, pos, vel) {
    const { body, side, local } = this.ledge;
    const point = this.toOwn(toWorld(body, local));
    this.ledge.point = point;
    const goal = { x: point.x - side * (BODY.halfWidth + 0.01), y: point.y - MOVE.hangReach };
    this.pullTowards(goal, 8, dt, pos, vel);
    return Math.hypot(goal.x - pos.x, goal.y - pos.y);
  }

  /**
   * Move towards `goal` by holding the ledge. Something loose only gets the player's weight from
   * that, where the player is, which is a little outside its edge. Moving into it would push it as
   * hard as it takes to get there, however heavy it is, so the player slides along it instead.
   */
  pullTowards(goal, fastest, dt, pos, vel) {
    const { body } = this.ledge;
    const to = {
      x: clamp((goal.x - pos.x) / dt, -fastest, fastest),
      y: clamp((goal.y - pos.y) / dt, -fastest, fastest),
    };
    if (body?.isDynamic()) {
      const weight = this.weightSpeed(dt) * BODY.mass;
      const { down } = this;
      this.kick(body, { x: down.x * weight, y: down.y * weight }, { x: pos.x, y: this.ledge.point.y });
      this.slideAlong(body, dt, pos, to);
    }
    Object.assign(vel, to);
  }

  /** Take away the part of a velocity that would press the player into a body. */
  slideAlong(body, dt, pos, vel) {
    for (let tries = 0; tries < 3; tries++) {
      const speed = Math.hypot(vel.x, vel.y);
      if (speed < 1e-3) return;
      const way = { x: vel.x / speed, y: vel.y / speed };
      const hit = this.senses.cast(this.senses.full, pos, way, speed * dt, (c) => c.parent()?.handle === body.handle);
      if (!hit) return;
      const { normal, point, distance } = hit;
      const under = this.speedAt(body, point);
      const into = (under.x - vel.x) * normal.x + (under.y - vel.y) * normal.y;
      const room = (-distance * (way.x * normal.x + way.y * normal.y)) / dt;
      if (into <= room + 1e-3) return;
      vel.x += normal.x * (into - room);
      vel.y += normal.y * (into - room);
    }
  }

  updateHang(dt, input, pos, vel) {
    const { side, body } = this.ledge;
    const away = input.x === -side;
    if (body?.isValid() === false || this.holdLedge(dt, pos, vel) > 0.5 || input.down) {
      this.letGo();
      return;
    }
    if (this.sinceJumpPress <= MOVE.jumpBuffer && away) {
      this.letGo();
      this.lastWallSide = side;
      this.wallJump(pos, vel);
      return;
    }
    // A short hold first, so a jump pressed on the way in doesn't skip the grab.
    if (this.stateTime < 0.08) return;
    if (input.upPressed || this.sinceJumpPress <= MOVE.jumpBuffer || (input.x === side && this.stateTime > 0.22)) {
      const { point } = this.ledge;
      const stand = this.senses.footing(pos, this.ledge);
      if (!stand) return;
      this.sinceJumpPress = Infinity;
      this.climbFrom = { x: pos.x - point.x, y: pos.y - point.y };
      this.climbTo = { x: stand.x - point.x, y: stand.y - point.y - 0.02, out: this.ledge.side * stand.out };
      this.setCrouch(stand.low);
      this.enter('climb');
      this.emit('climb');
    }
  }

  letGo() {
    this.ledge = null;
    this.grabCooldown = MOVE.grabCooldown;
    this.sinceGround = Infinity;
    this.enter('air');
  }

  get climbProgress() {
    return this.state === 'climb' ? clamp(this.stateTime / MOVE.climbTime, 0, 1) : 0;
  }

  updateClimb(dt, pos, vel) {
    const { body, local } = this.ledge;
    if (body?.isValid() === false) {
      this.letGo();
      return;
    }
    const point = this.toOwn(toWorld(body, local));
    this.ledge.point = point;
    const t = this.climbProgress;
    // Up first, then over, so the body clears the corner.
    const wait = this.climbTo.out ? 0.2 : 0; // until they are clear of an edge that sticks out
    const up = clamp((t - wait) / (0.7 - wait), 0, 1);
    const over = clamp((t - 0.62) / 0.38, 0, 1);
    const rise = 1 - (1 - up) ** 2;
    const shift = over * over * (3 - 2 * over);
    const to = this.climbTo;
    const lean = clamp(t / 0.2, 0, 1) * (1 - shift);
    const goal = {
      x: point.x + this.climbFrom.x + (to.x - this.climbFrom.x) * shift - to.out * lean,
      y: point.y + this.climbFrom.y + (to.y - this.climbFrom.y) * rise,
    };
    this.pullTowards(goal, 10, dt, pos, vel);
    if (Math.hypot(goal.x - pos.x, goal.y - pos.y) > 0.6) {
      this.letGo();
    } else if (t >= 1) {
      const under = this.speedAt(body, point);
      vel.x = under.x;
      vel.y = under.y;
      this.ledge = null;
      this.surfaceSpeed = 0;
      this.enter('ground');
    }
  }
}
