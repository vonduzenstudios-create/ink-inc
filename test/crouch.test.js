import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier2d-compat';
import { Motor } from '../src/player/motor.js';
import { BODY, MOVE } from '../src/player/tuning.js';

const DT = 1 / 60;
const REST = BODY.halfHeight;
const DOWN = { down: true };
const JUMP = { jumpPressed: true, jumpHeld: true };

before(() => RAPIER.init());

/** A world with a floor at y = 0, plus whatever `build` adds. */
function setup(build = () => {}, spawn = { x: 0, y: REST + 0.02 }) {
  const world = new RAPIER.World({ x: 0, y: -20 });
  world.timestep = DT;
  const box = (left, bottom, w, h, body = RAPIER.RigidBodyDesc.fixed()) => {
    const made = world.createRigidBody(body.setTranslation(left + w / 2, bottom + h / 2));
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setDensity(20).setFriction(0.6), made);
    return made;
  };
  const poly = (...points) => world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(points)));
  box(-100, -1, 200, 1);
  const extra = build({ world, box, poly });
  const motor = new Motor({ RAPIER, world, spawn });
  world.step();
  const sim = {
    world, motor, extra, maxY: -Infinity, events: [],
    get pos() { return motor.body.translation(); },
    run(seconds, keys = {}, each = () => {}) {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        motor.update(DT, { x: 0, up: false, down: false, jumpHeld: false, ...keys, jumpPressed: i === 0 && !!keys.jumpPressed, upPressed: i === 0 && !!keys.upPressed });
        world.step();
        sim.events.push(...motor.events.splice(0));
        sim.maxY = Math.max(sim.maxY, sim.pos.y);
        each(i);
      }
      return sim;
    },
  };
  return sim.run(0.3);
}
const roof = (left, width, room = 0.8) => ({ box }) => box(left, room, width, 1);

test('down crouches at once and letting go stands up, without moving the feet', () => {
  const s = setup();
  s.run(DT, DOWN);
  assert.ok(s.motor.crouching);
  s.run(0.5, DOWN, () => assert.ok(Math.abs(s.pos.y - REST) < 0.02, `y ${s.pos.y}`));
  assert.equal(s.motor.state, 'ground');
  s.run(DT);
  assert.ok(!s.motor.crouching);
  s.run(0.3, {}, () => assert.ok(Math.abs(s.pos.y - REST) < 0.02, `y ${s.pos.y}`));
  assert.ok(Math.abs(s.motor.body.mass() - BODY.mass) < 0.1);
});

test('crouch walking is slower than running, and starts and stops fast', () => {
  const s = setup().run(0.2, DOWN);
  s.run(0.15, { ...DOWN, x: 1 });
  assert.ok(Math.abs(s.motor.velocity.x - MOVE.crouchSpeed) < 0.05, `${s.motor.velocity.x}`);
  s.run(0.1, DOWN);
  assert.ok(Math.abs(s.motor.velocity.x) < 0.01);
});

test('crouching at a run slides a short way', () => {
  const s = setup().run(0.5, { x: 1 });
  const { x } = s.pos;
  s.run(DT, DOWN);
  assert.ok(s.motor.sliding);
  s.run(1, DOWN);
  assert.ok(s.pos.x - x > 1 && s.pos.x - x < 2, `${s.pos.x - x} m`);
  assert.ok(!s.motor.sliding && Math.abs(s.motor.velocity.x) < 0.01);
});

test('a low gap stops someone who stands, and lets them through crouched', () => {
  assert.ok(setup(roof(2, 3)).run(2, { x: 1 }).pos.x < 2);
  assert.ok(setup(roof(2, 3)).run(0.1, DOWN).run(3, { ...DOWN, x: 1 }).pos.x > 5.5);
  assert.ok(setup(roof(2, 3)).run(0.12, { x: 1 }).run(3, { ...DOWN, x: 1 }).pos.x > 5.5, 'sliding in');
});

test('stays crouched without room to stand, and gets up once there is', () => {
  const s = setup(roof(2, 3)).run(0.1, DOWN).run(1.3, { ...DOWN, x: 1 });
  s.run(0.3);
  assert.ok(s.motor.crouching && Math.abs(s.pos.y - REST) < 0.02);
  s.run(0.3, JUMP);
  assert.ok(s.motor.crouching && s.maxY < REST + 0.05, 'jumped into the roof');
  s.run(2, { x: 1 });
  assert.ok(!s.motor.crouching && s.pos.x > 5.5);
});

test('crouches and walks on a slope without leaving it', () => {
  const s = setup(({ poly }) => poly(3, 0, 10, 7 * Math.tan(Math.PI / 6), 17, 0));
  s.run(0.1, DOWN).events.length = 0;
  s.run(7, { ...DOWN, x: 1 });
  assert.ok(s.maxY > 4 && s.pos.x > 14, `${s.maxY} ${s.pos.x}`);
  assert.ok(!s.events.some(({ type }) => type === 'land'));
  const hill = setup(({ poly }) => poly(-10, 0, 10, 0, 10, 20 * Math.tan(Math.PI / 6)), { x: 0, y: 7 }).run(1, DOWN);
  const { x } = hill.pos;
  assert.ok(Math.abs(hill.run(1, DOWN).pos.x - x) < 0.02, 'slid down');
  assert.ok(hill.run(0.1).motor.crouching === false);
});

test('crouch walks up a small step under a low roof', () => {
  const s = setup(({ box }) => { box(2, 0, 3, 0.1); box(2, 0.95, 3, 1); });
  assert.ok(s.run(0.1, DOWN).run(3, { ...DOWN, x: 1 }).pos.x > 5);
});

test('rides something that moves, and does not push it along by crouching', () => {
  const s = setup(({ box }) => {
    const cart = box(-2, 0.05, 6, 0.3, RAPIER.RigidBodyDesc.kinematicVelocityBased());
    cart.setLinvel({ x: 2, y: 0 }, true);
    return cart;
  }, { x: 0, y: REST + 0.4 });
  s.run(0.3, DOWN);
  const gap = s.pos.x - s.extra.translation().x;
  s.run(2, DOWN);
  assert.ok(Math.abs(s.pos.x - s.extra.translation().x - gap) < 0.05);
  assert.equal(s.motor.state, 'ground');
});

test('a jump with down held stays low and lands inside a raised hole', () => {
  const s = setup(({ box }) => { box(1.5, 0, 4, 2.2); box(1.5, 3.1, 4, 5); });
  s.run(0.1, DOWN).run(0.2, { ...DOWN, ...JUMP }).run(1.5, { ...DOWN, x: 1, jumpHeld: true });
  assert.ok(s.motor.crouching && s.pos.x > 2 && s.pos.y > 2.9, `${s.pos.x} ${s.pos.y}`);
});

test('letting go of down in the air stands up', () => {
  const s = setup().run(0.1, DOWN).run(0.1, { ...DOWN, ...JUMP });
  assert.ok(s.motor.crouching && s.motor.state === 'air');
  assert.ok(!s.run(DT * 2, { jumpHeld: true }).motor.crouching);
});

test('down still lets go of a ledge, and climbing into a low hole ends crouched', () => {
  const wall = ({ box }) => { box(1, 0, 4, 3); box(1, 3.8, 4, 3); };
  const grab = () => setup(wall, { x: 0.7, y: 2.6 });
  const s = grab();
  assert.equal(s.motor.state, 'hang');
  s.run(0.1, DOWN);
  assert.equal(s.motor.state, 'air');
  assert.ok(!s.motor.crouching);
  const up = grab().run(0.6, { x: 1 }).run(0.3);
  assert.ok(up.motor.crouching && up.motor.state === 'ground' && up.pos.y > 3.7, `${up.motor.state} ${up.pos.x} ${up.pos.y}`);
  up.run(2, { x: 1 });
  assert.ok(up.pos.x > 3);
});

test('starting over stands up', () => {
  const s = setup().run(0.2, DOWN);
  s.motor.reset({ x: 0, y: REST });
  assert.ok(!s.motor.crouching);
});
