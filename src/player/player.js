import { page } from '../art/page.js';
import { emit } from '../core/events.js';
import { Trail } from '../looks/trail.js';
import { worn } from '../looks/worn.js';
import { Deaths } from '../deaths/index.js';
import { Animator } from './animator.js';
import { Figure } from './figure.js';
import { PlayerInput } from './input.js';
import { Motor } from './motor.js';
import { Puffs } from './puffs.js';
import { BreathArt } from './breathArt.js';
import { helmetArt } from '../sea/helmet.js';
import { BODY, BREATH, MOVE } from './tuning.js';

const BRACE = 0.5; // share of the page's tilt that they lean back up
const DEPTH = 3; // drawn in front of the level and its crates

/**
 * The stick figure. Call `fixedUpdate(dt)` just before every physics step and
 * `render(alpha)` every frame, where alpha is how far the frame lies between
 * the last two steps. Animation runs on physics time, so it slows down with it.
 */
export class Player {
  constructor({ RAPIER, world, scene, spawn, bottom = -Infinity, input = new PlayerInput(), motor = null, gravity, isAfloat, findRope, getSolids, isUnderWater, getLook = worn }) {
    this.spawn = { ...spawn };
    this.bottom = bottom; // falling below this starts the player over
    this.input = input;
    this.motor = motor ?? new Motor({ RAPIER, world, spawn, gravity, isAfloat, findRope, isUnderWater });
    this.isUnderWater = isUnderWater;
    this.animator = new Animator();
    this.figure = new Figure(getLook);
    this.getLook = getLook;
    this.puffs = new Puffs();
    this.breathArt = new BreathArt();
    this.trail = new Trail();
    this.dead = false;
    this.helmet = null; // its artwork, once they have one
    this.bubbles = 0;
    this.scene = scene;
    scene.add(this.figure.mesh, this.puffs.mesh, this.breathArt.mesh, this.trail.mesh);
    this.deaths = new Deaths({ scene, getSolids, isUnderWater, getLook });

    this.previous = { ...spawn };
    this.position = { ...spawn }; // body centre as drawn, for the camera
    this.stepOffset = 0;
    this.clock = 0;
    this.dt = 0;
    this.drawnTime = 0;
    this.puffTimer = 0;
    this.braced = 0;
  }

  get body() {
    return this.motor.body;
  }

  get collider() {
    return this.motor.collider;
  }

  /** Where their feet are, as drawn. */
  get feet() {
    return this.#under(this.position);
  }

  /** Where the feet are of a body with its middle at a place on the page. */
  #under({ x, y }) {
    const down = this.motor.toPage({ x: 0, y: -BODY.halfHeight });
    return { x: x + down.x, y: y + down.y };
  }

  /** Whether they wear a diving helmet. */
  set diver(isDiver) {
    this.motor.diver = isDiver;
    if (isDiver && !this.helmet) {
      this.helmet = helmetArt(undefined, { worn: true });
      this.figure.mesh.add(this.helmet);
    }
    if (this.helmet) this.helmet.visible = isDiver;
  }

  get diver() {
    return this.motor.diver ?? false;
  }

  /** Back to the start. The level restart calls this. */
  reset() {
    this.dead = false;
    this.motor.reset(this.spawn);
    this.previous = { ...this.spawn };
    Object.assign(this.position, this.spawn);
    this.stepOffset = 0;
  }

  /** Die in one of the ways in src/deaths. What it leaves behind stays on the page after they are back. */
  die(kind, a = 0, b = 0) {
    const { x, y } = this.motor.body.translation();
    this.dead = true;
    // Where the body is now, for as long as they are dead.
    const follow = () => (this.dead ? this.#under(this.position) : null);
    this.deaths.play(kind, { feet: this.#under({ x, y }), upright: this.motor.turn, pose: this.shownPose, turn: this.animator.turn, a, b, follow });
    this.motor.events = [];
    emit('die', { kind, x, y });
  }

  /** Breathe what is around the head: `gas` is how much of it is helium, from 0 to 1. Returns false once they are out of breath. */
  breathe(dt, gas) {
    const { motor } = this;
    const change = gas > BREATH.thin ? -gas / BREATH.lasts : 1 / BREATH.returns;
    motor.breath = Math.min(1, Math.max(0, motor.breath + change * dt));
    return motor.breath > 0;
  }

  /** Move over with the page, still at the same speed. */
  shift({ x, y }) {
    const at = this.body.translation();
    this.body.setTranslation({ x: at.x + x, y: at.y + y }, true);
    for (const place of [this.previous, this.position]) {
      place.x += x;
      place.y += y;
    }
  }

  /** Come out of a rabbit hole somewhere else, at the speed that the body has now. */
  warp(shift) {
    this.motor.fly();
    this.shift(shift);
    this.stepOffset = 0;
  }

  /** Let time go by while the player is dead, in place of `fixedUpdate`. */
  wait(dt) {
    const { x, y } = this.motor.body.translation();
    this.previous = { x, y };
    this.stepOffset = 0;
    this.clock += dt;
    this.dt = dt;
  }

  /** Step up onto a line that was drawn through the player's feet. */
  stepOver(points, radius) {
    this.#easeUp(this.motor.stepOver(points, radius));
  }

  /** The body hopped up at once. The drawing eases up after it. */
  #easeUp(lift) {
    const up = this.motor.toPage({ x: 0, y: lift });
    this.previous = { x: this.previous.x + up.x, y: this.previous.y + up.y };
    this.stepOffset -= lift;
  }

  fixedUpdate(dt) {
    if (this.motor.body.translation().y < this.bottom) this.reset();
    const { x, y } = this.motor.body.translation();
    this.previous = { x, y };
    this.motor.update(dt, this.input.read());
    if (this.motor.stepLift) this.#easeUp(this.motor.stepLift);
    this.clock += dt;
    this.dt = dt;
  }

  render(alpha) {
    const now = this.clock - this.dt * (1 - alpha);
    const dt = Math.max(0, now - this.drawnTime);
    this.drawnTime = Math.max(now, this.drawnTime);

    const current = this.motor.body.translation();
    this.stepOffset *= Math.exp(-dt * 20);
    const up = this.motor.toPage({ x: 0, y: this.stepOffset });
    this.position.x = this.previous.x + (current.x - this.previous.x) * alpha + up.x;
    this.position.y = this.previous.y + (current.y - this.previous.y) * alpha + up.y;
    const { feet } = this;
    const own = this.motor.toOwn(feet); // as they see it themselves

    for (const event of this.motor.events.splice(0)) {
      this.animator.handle(event);
      emit('player', { ...event, ...feet, state: this.motor.state });
      this.addPuffs(event, feet);
    }
    this.trailPuffs(dt, feet);

    const pose = this.animator.update(dt, this.motor, own, (x) => this.groundAt(own, x));
    this.shownPose = pose;
    const { breath, crouching, headroom } = this.motor;
    this.figure.draw(pose, this.animator.turn, this.animator.time, { breath, room: crouching ? headroom : Infinity });
    // For what a theme draws on them (src/art/themes): which way up they are, and where their head is, from the middle of the body.
    Object.assign(this.position, { turn: this.figure.mesh.rotation.z, head: this.dead ? null : { x: this.figure.headAt.x, y: this.figure.headAt.y - BODY.halfHeight } });
    if (this.dead) this.breathArt.hide();
    else this.breathArt.draw(breath, this.figure.headAt, this.animator.time, dt);
    this.breathArt.mesh.rotation.z = this.motor.turn;
    this.breathArt.mesh.position.set(feet.x, feet.y, DEPTH + 0.1);
    this.figure.mesh.position.set(feet.x, feet.y, DEPTH);
    this.figure.mesh.rotation.z = this.motor.turn + this.#brace(dt) + this.#swim(dt);
    this.puffs.mesh.position.z = DEPTH - 0.2;
    this.puffs.update(dt);
    this.trail.update(dt, this.getLook().trail, this.dead ? null : feet);
    this.deaths.update(dt);
  }

  /** A diver leans the way they swim, and leaves bubbles. */
  #swim(dt) {
    if (!this.diver) return 0;
    const { x, y } = this.figure.headAt;
    this.helmet.position.set(x, y, 0.6);
    const isIn = !this.dead && Boolean(this.isUnderWater?.(this.position));
    if (isIn && (this.bubbles -= dt) < 0) {
      this.bubbles = 0.25 + Math.random() * 0.5;
      this.puffs.add(this.position.x + x, this.position.y - BODY.halfHeight + y + 0.35, 0, 3.4, { size: 0.09, life: 0.9 });
    }
    const goal = isIn && this.motor.state === 'air' ? -this.motor.velocity.x * 0.11 : 0;
    this.swum = (this.swum ?? 0) + (goal - (this.swum ?? 0)) * (1 - Math.exp(-9 * dt));
    return this.swum;
  }

  /** On a tipped page they lean against it a little. It is only for show: they stand as firm as ever. */
  #brace(dt) {
    const { x, y } = page.down.value;
    const goal = !this.dead && ['ground', 'air'].includes(this.motor.state) ? Math.atan2(x, -y) * BRACE : 0;
    this.braced += (goal - this.braced) * (1 - Math.exp(-14 * dt));
    return this.braced;
  }

  /** The ground some way ahead of their feet, which are at a place as the motor sees it. */
  groundAt(feet, x) {
    const up = 0.35;
    const hit = this.motor.senses.ray({ x: feet.x + x, y: feet.y + up }, { x: 0, y: -1 }, up + 0.4);
    if (!hit || hit.distance === 0 || hit.normal.y < 0.5) return null;
    return { height: up - hit.distance, slope: Math.atan2(-hit.normal.x, hit.normal.y) };
  }

  addPuffs(event, feet) {
    // All of them fly off as if the player stood upright, so where they don't, turn them.
    this.puffs.turn = this.motor.turn;
    if (event.type === 'land') emit('land', { ...feet, speed: event.speed });
    if (event.type === 'land' && event.speed > 4) this.puffs.burst(feet.x, feet.y, Math.min(event.speed / 14, 1.2));
    if (event.type === 'jump') this.puffs.burst(feet.x, feet.y, 0.45);
    if (event.type === 'wallJump') {
      const x = event.side * BODY.halfWidth;
      this.puffs.add(feet.x, feet.y, -event.side * 1.2, 1.4, { from: { x, y: 0.3 } });
      this.puffs.add(feet.x, feet.y, -event.side * 1.6, -1.2, { from: { x, y: 0.1 } });
    }
  }

  trailPuffs(dt, feet) {
    this.puffTimer -= dt;
    if (this.puffTimer > 0) return;
    this.puffs.turn = this.motor.turn;
    const { state, facing, skidding, crouching, surfaceSpeed, velocity } = this.motor;
    if (state === 'ground' && crouching && Math.abs(surfaceSpeed) > MOVE.crouchSpeed * 1.4) {
      const way = Math.sign(surfaceSpeed);
      this.puffs.add(feet.x, feet.y, -way * 0.8, 0.9, { from: { x: -way * 0.2, y: 0.05 }, size: 0.1 });
      this.puffTimer = 0.05;
    } else if (state === 'ground' && skidding && Math.abs(surfaceSpeed) > 2) {
      this.puffs.add(feet.x, feet.y, -facing * 1.6, 1.1, { from: { x: -facing * 0.4, y: 0.06 }, size: 0.11 });
      this.puffTimer = 0.04;
    } else if (state === 'wall' && velocity.y < -1) {
      this.puffs.add(feet.x, feet.y, -facing * 0.5, 1.2, { from: { x: facing * (BODY.halfWidth - 0.04), y: 0.35 }, size: 0.08, life: 0.28 });
      this.puffTimer = 0.09;
    }
  }

  dispose() {
    this.input.dispose?.();
    this.scene.remove(this.figure.mesh, this.puffs.mesh, this.breathArt.mesh, this.trail.mesh);
    this.breathArt.dispose();
    this.helmet?.traverse(({ geometry, material }) => {
      geometry?.dispose();
      material?.dispose();
    });
    this.figure.dispose();
    this.puffs.dispose();
    this.trail.dispose();
    this.deaths.clear();
    this.motor.world.removeRigidBody(this.motor.body);
  }
}
