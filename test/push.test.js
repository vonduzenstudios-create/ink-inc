import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier2d-compat';
import { Motor } from '../src/player/motor.js';
import { BODY } from '../src/player/tuning.js';

const DT = 1 / 60;
const FOOT = 4; // where the hill starts
const TOP = 3; // how high it is

before(() => RAPIER.init());

/** Flat ground, then a hill that can be bumpy, and flat ground on top of it. */
function setup({ degrees = 30, bump = 0, build }) {
  const world = new RAPIER.World({ x: 0, y: -20 });
  world.timestep = DT;
  world.numSolverIterations = 8;
  const rise = Math.tan((degrees * Math.PI) / 180);
  const points = [{ x: -20, y: 0 }, { x: FOOT, y: 0 }];
  for (let x = 0.5, up = 1; x * rise < TOP - 0.3; x += 0.45, up = -up) if (bump) points.push({ x: FOOT + x, y: x * rise + up * bump });
  points.push({ x: FOOT + TOP / rise, y: TOP }, { x: 40, y: TOP });
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  points.slice(1).forEach((b, i) => {
    const a = points[i];
    for (const corners of [[a, { x: a.x, y: -3 }, { x: b.x, y: -3 }], [a, { x: b.x, y: -3 }, b]]) {
      world.createCollider(RAPIER.ColliderDesc.triangle(...corners).setFriction(0.9), ground);
    }
  });
  const loose = (x, y, desc, mass) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y));
    world.createCollider(desc.setMass(mass).setFriction(0.6), body);
    return body;
  };
  const thing = build({ world, loose });
  const motor = new Motor({ RAPIER, world, spawn: { x: 1, y: BODY.halfHeight + 0.02 } });
  world.step();
  return {
    world, motor, thing,
    run(seconds, x = 0, until = () => false) {
      for (let i = 0; i < seconds / DT; i++) {
        motor.update(DT, { x, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false });
        world.step();
        if (until()) return i * DT;
      }
      return null;
    },
  };
}

const crate = (size, mass) => ({ loose }) => loose(2.2, size / 2 + 0.01, RAPIER.ColliderDesc.cuboid(size / 2, size / 2), mass);
const upTheHill = (s) => s.run(8, 1, () => s.thing.translation().y > TOP + 0.2 && s.thing.translation().x > FOOT + 6);

test('a crate tips to lie flat on a slope while it is pushed up', () => {
  const s = setup({ build: crate(1, 30) });
  s.run(5, 1, () => s.thing.translation().x > FOOT + 3);
  assert.ok(s.thing.translation().x > FOOT + 3, `stuck at ${s.thing.translation().x - FOOT}`);
  const slope = Math.PI / 6;
  assert.ok(Math.abs(s.thing.rotation() - slope) < 0.35, `angle ${s.thing.rotation()}`);

  // Letting go lets it settle there.
  s.run(2);
  const { x } = s.thing.translation();
  s.run(1);
  assert.ok(Math.abs(s.thing.translation().x - x) < 0.02, 'rests');
  assert.ok(Math.abs(s.thing.rotation() - slope) < 0.05, `rests at ${s.thing.rotation()}`);
});

test('all kinds of things can be pushed up smooth and bumpy hills', () => {
  const rock = [-0.6, -0.4, 0.1, -0.55, 0.6, -0.2, 0.5, 0.4, -0.1, 0.5, -0.55, 0.2];
  const things = {
    crate: crate(1, 30),
    'small crate': crate(0.7, 15),
    'big crate': crate(1.2, 43),
    plank: ({ loose }) => loose(2.3, 0.31, RAPIER.ColliderDesc.cuboid(0.8, 0.3), 29),
    ball: ({ loose }) => loose(2.2, 0.61, RAPIER.ColliderDesc.ball(0.6), 34),
    rock: ({ loose }) => loose(2.2, 0.6, RAPIER.ColliderDesc.convexHull(new Float32Array(rock)), 29),
  };
  for (const [name, build] of Object.entries(things)) {
    for (const bump of [0, 0.06]) {
      const s = setup({ bump, build });
      assert.notEqual(upTheHill(s), null, `${name}, bumps of ${bump}: at ${s.thing.translation().x - FOOT}, ${s.thing.translation().y}`);
    }
  }
});

test('heavier things take longer to push up, and very heavy ones do not move', () => {
  const [light, heavy] = [20, 60].map((mass) => upTheHill(setup({ build: crate(1, mass) })));
  assert.ok(heavy > light * 1.3, `light ${light}, heavy ${heavy}`);
  const s = setup({ build: crate(1, 400) });
  s.run(3, 1);
  assert.ok(Math.abs(s.thing.translation().x - 2.2) < 0.1, `moved to ${s.thing.translation().x}`);
});

test('hands do not push a line that lies on the ground', () => {
  const s = setup({ build: ({ loose }) => loose(2.5, 0.1, RAPIER.ColliderDesc.roundCuboid(0.9, 0.01, 0.08), 15) });
  assert.equal(s.run(0.5, 1, () => s.motor.hold !== null), null);
});

test('pushing on the wheel of a car that they ride does not drive it', () => {
  const s = setup({
    build: ({ world, loose }) => {
      const cart = loose(1, 0.5, RAPIER.ColliderDesc.cuboid(1.2, 0.1), 20);
      for (const side of [-1, 1]) {
        const wheel = loose(1 + side * 1.1, 0.7, RAPIER.ColliderDesc.ball(0.65), 15);
        wheel.collider(0).setCollisionGroups(0x00020001);
        world.createImpulseJoint(RAPIER.JointData.revolute({ x: side * 1.1, y: 0.2 }, { x: 0, y: 0 }), cart, wheel, true);
      }
      cart.collider(0).setCollisionGroups(0x00020001);
      return cart;
    },
  });
  s.motor.body.setTranslation({ x: 1, y: 0.6 + BODY.halfHeight + 0.03 }, true);
  s.run(0.5);
  const { x } = s.thing.translation();
  s.run(1.5, 1);
  assert.equal(s.motor.hold, null);
  assert.ok(Math.abs(s.thing.translation().x - x) < 1.5, `rolled ${s.thing.translation().x - x}`);
});
