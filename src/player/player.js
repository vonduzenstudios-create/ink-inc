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
  constructor({ RAPIER, world, scene, spawn, bottom = -Infinity, input = new PlayerInput(), motor = null, isAfloat, findRope, getSolids, isUnderWater, getLook = worn }) {
    this.spawn = { ...spawn };
    this.bottom = bottom; // falling below this starts the player over
    this.input = input;
    this.motor = motor ?? new Motor({ RAPIER, world, spawn, isAfloat, findRope, isUnderWater });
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
    return { x: this.position.x, y: this.position.y - BODY.halfHeight };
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
    const follow = () => (this.dead ? { x: this.position.x, y: this.position.y - BODY.halfHeight } : null);
    this.deaths.play(kind, { feet: { x, y: y - BODY.halfHeight }, pose: this.shownPose, turn: this.animator.turn, a, b, follow });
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
    const lift = this.motor.stepOver(points, radius);
    this.previous.y += lift;
    this.stepOffset -= lift;
  }

  fixedUpdate(dt) {
    if (this.motor.body.translation().y < this.bottom) this.reset();
    const { x, y } = this.motor.body.translation();
    this.previous = { x, y };
    this.motor.update(dt, this.input.read());
    if (this.motor.stepLift) {
      // The body hops up a small step at once; the drawing eases up after it.
      this.previous.y += this.motor.stepLift;
      this.stepOffset -= this.motor.stepLift;
    }
    this.clock += dt;
    this.dt = dt;
  }

  render(alpha) {
    const now = this.clock - this.dt * (1 - alpha);
    const dt = Math.max(0, now - this.drawnTime);
    this.drawnTime = Math.max(now, this.drawnTime);

    const current = this.motor.body.translation();
    this.stepOffset *= Math.exp(-dt * 20);
    this.position.x = this.previous.x + (current.x - this.previous.x) * alpha;
    this.position.y = this.previous.y + (current.y - this.previous.y) * alpha + this.stepOffset;
    const feet = { x: this.position.x, y: this.position.y - BODY.halfHeight };

    for (const event of this.motor.events.splice(0)) {
      this.animator.handle(event);
      emit('player', { ...event, ...feet, state: this.motor.state });
      this.addPuffs(event, feet);
    }
    this.trailPuffs(dt, feet);

    const pose = this.animator.update(dt, this.motor, feet, (x) => this.groundAt(feet, x));
    this.shownPose = pose;
    const { breath, crouching, headroom } = this.motor;
    this.figure.draw(pose, this.animator.turn, this.animator.time, { breath, room: crouching ? headroom : Infinity });
    if (this.dead) this.breathArt.hide();
    else this.breathArt.draw(breath, this.figure.headAt, this.animator.time, dt);
    this.breathArt.mesh.position.set(feet.x, feet.y, DEPTH + 0.1);
    this.figure.mesh.position.set(feet.x, feet.y, DEPTH);
    this.figure.mesh.rotation.z = this.#brace(dt) + this.#swim(dt);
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

  groundAt(feet, x) {
    const up = 0.35;
    const hit = this.motor.senses.ray({ x: feet.x + x, y: feet.y + up }, { x: 0, y: -1 }, up + 0.4);
    if (!hit || hit.distance === 0 || hit.normal.y < 0.5) return null;
    return { height: up - hit.distance, slope: Math.atan2(-hit.normal.x, hit.normal.y) };
  }

  addPuffs(event, feet) {
    if (event.type === 'land') emit('land', { ...feet, speed: event.speed });
    if (event.type === 'land' && event.speed > 4) this.puffs.burst(feet.x, feet.y, Math.min(event.speed / 14, 1.2));
    if (event.type === 'jump') this.puffs.burst(feet.x, feet.y, 0.45);
    if (event.type === 'wallJump') {
      const x = feet.x + event.side * BODY.halfWidth;
      this.puffs.add(x, feet.y + 0.3, -event.side * 1.2, 1.4);
      this.puffs.add(x, feet.y + 0.1, -event.side * 1.6, -1.2);
    }
  }

  trailPuffs(dt, feet) {
    this.puffTimer -= dt;
    if (this.puffTimer > 0) return;
    const { state, facing, skidding, crouching, surfaceSpeed, velocity } = this.motor;
    if (state === 'ground' && crouching && Math.abs(surfaceSpeed) > MOVE.crouchSpeed * 1.4) {
      const way = Math.sign(surfaceSpeed);
      this.puffs.add(feet.x - way * 0.2, feet.y + 0.05, -way * 0.8, 0.9, { size: 0.1 });
      this.puffTimer = 0.05;
    } else if (state === 'ground' && skidding && Math.abs(surfaceSpeed) > 2) {
      this.puffs.add(feet.x - facing * 0.4, feet.y + 0.06, -facing * 1.6, 1.1, { size: 0.11 });
      this.puffTimer = 0.04;
    } else if (state === 'wall' && velocity.y < -1) {
      this.puffs.add(feet.x + facing * (BODY.halfWidth - 0.04), feet.y + 0.35, -facing * 0.5, 1.2, { size: 0.08, life: 0.28 });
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
