import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier2d-compat';
import { Crush } from '../src/deaths/crush.js';
import { crossing, slopeUnder } from '../src/deaths/drops.js';
import { DEATHS } from '../src/deaths/index.js';
import { dip } from '../src/ink/inks.js';
import { weldsBetween } from '../src/ink/parts.js';
import { createBody, makePart } from '../src/ink/stroke.js';
import { Motor } from '../src/player/motor.js';
import { EVENTS } from '../src/replay/format.js';

const DT = 1 / 60;
const NONE = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };

before(() => RAPIER.init());

/** Runs the player beside whatever `build` adds. Returns how they died, or null. */
function live(build, { keys = {}, seconds = 3, each = () => {} } = {}) {
  const world = new RAPIER.World({ x: 0, y: -20 });
  world.timestep = DT;
  world.numSolverIterations = 8;
  const { fixed, dynamic } = RAPIER.RigidBodyDesc;
  const add = (desc, shape, x, y) => {
    const body = world.createRigidBody(desc.setTranslation(x, y).setCcdEnabled(true));
    world.createCollider(shape.setFriction(0.8), body);
    return body;
  };
  const box = (x, y, w, h) => add(fixed(), RAPIER.ColliderDesc.cuboid(w / 2, h / 2), x, y);
  const crate = (x, y, w, h, mass) => add(dynamic(), RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setMass(mass), x, y);
  const ball = (x, y, r, mass) => add(dynamic(), RAPIER.ColliderDesc.ball(r).setMass(mass), x, y);
  box(0, -0.5, 200, 1);
  const motor = new Motor({ RAPIER, world, spawn: { x: 0, y: 0.82 } });
  const crush = new Crush();
  const made = build({ world, box, crate, ball, motor });
  for (let i = 0; i < seconds / DT; i++) {
    motor.update(DT, { ...NONE, ...(typeof keys === 'function' ? keys(i * DT) : keys) });
    each(made, i * DT);
    crush.before(world);
    world.step();
    const death = crush.after(motor, DT);
    if (death) return death;
  }
  return null;
}

test('every death can be saved in a replay', () => {
  for (const kind in DEATHS) assert.ok(EVENTS.includes(kind), kind);
});

test('something heavy that falls on the player squashes them, standing or crouched', () => {
  const ball = ({ ball: add }) => add(0.1, 7, 1.1, 165);
  assert.equal(live(ball)?.kind, 'squash');
  assert.equal(live(ball, { keys: { down: true } })?.kind, 'squash');
  assert.equal(live(({ crate }) => crate(0, 6, 1.5, 1, 200))?.kind, 'squash');
});

test('crates and light drawings do not, from however high', () => {
  for (const height of [2.5, 5, 10, 20]) {
    assert.equal(live(({ crate }) => crate(0.1, height, 1, 1, 30)), null, `crate from ${height}`);
    assert.equal(live(({ ball }) => ball(0.1, height, 1, 60)), null, `drawing from ${height}`);
  }
  assert.equal(live(({ crate }) => [crate(0, 2.2, 1, 1, 43), crate(0, 3.3, 1, 1, 43)]), null, 'two crates on the head');
});

/** Pen lines on top of each other, as a scribble back and forth makes them. */
const scribble = (length, passes, x, y) => ({ world }) => {
  const physics = { RAPIER, world };
  const parts = [];
  const welds = [];
  for (let i = 0; i < passes; i++) {
    const at = y + i * 0.03;
    const part = makePart(physics, { points: [{ x: x - length / 2, y: at }, { x: x + length / 2, y: at }], closed: false }, dip('black'));
    if (parts.length) welds.push(...weldsBetween(part, parts.at(-1)));
    parts.push(part);
  }
  return createBody(physics, parts, welds).body;
};

test('a scribble is as deadly as its weight, also when it hits with its end', () => {
  for (const x of [0.05, 0.7, 1.1]) {
    const kill = scribble(2, 10, x, 6);
    assert.equal(live(kill)?.kind, 'squash', `151 kg, ${x} m to the side`);
    assert.equal(live(scribble(2, 5, x, 6)), null, `76 kg, ${x} m to the side`);
  }
});

test('a boulder that comes rolling runs the player over, also when they run away or lean against it', () => {
  const rolling = (speed) => ({ ball }) => {
    const body = ball(-5, 1.5, 1.5, 630);
    body.setLinvel({ x: speed, y: 0 }, true);
    body.setAngvel(-speed / 1.5, true);
  };
  const hit = live(rolling(7));
  assert.equal(hit?.kind, 'rollOver');
  assert.ok(hit.a > 5 && Math.abs(hit.b - 1.5) < 0.1, `${hit.a} ${hit.b}`);
  assert.equal(live(rolling(7), { keys: { x: -1 } })?.kind, 'rollOver');
  assert.equal(live(rolling(11), { keys: { x: 1 } })?.kind, 'rollOver');
  assert.equal(live(rolling(1.5)), null, 'a slow one only pushes');
});

test('running into a boulder, pushing it and jumping on it are safe', () => {
  const still = ({ ball }) => ball(4, 1.5, 1.5, 630);
  assert.equal(live(still, { keys: { x: 1 } }), null);
  const hop = (t) => ({ x: 1, jumpHeld: true, jumpPressed: Math.floor(t / DT) % 40 === 0 });
  assert.equal(live(still, { keys: hop }), null);
});

test('a boulder that presses the player against a wall squashes them on it', () => {
  const death = live(({ box, ball }) => {
    box(1, 2, 1, 4);
    return ball(-1.9, 1.5, 1.5, 630);
  }, { each: (body) => body.applyImpulse({ x: 6000 * DT, y: 0 }, true) });
  assert.equal(death?.kind, 'squash');
  assert.equal(death.a, 1);
});

/** A plank on a pivot, with its right end on the floor, and the player at its raised end. */
const seesaw = (density, load = () => {}) => (tools) => {
  const { world, box } = tools;
  const plank = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(6, 1.1).setRotation(-0.284).setCcdEnabled(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(2.7, 0.15).setTranslation(0.7, 0).setDensity(density).setFriction(0.9), plank);
  world.createImpulseJoint(RAPIER.JointData.revolute({ x: 6, y: 1.6 }, { x: 0, y: 0 }), box(0, -0.5, 1, 1), plank, true);
  load(tools);
};

test('running, jumping or crouching into the gap under a seesaw is safe, light or heavy', () => {
  for (const density of [14, 150]) {
    for (const keys of [
      { x: 1 }, { x: 1, down: true }, { x: 1, jumpHeld: true, jumpPressed: true },
      (t) => ({ x: 1, down: t % 1 > 0.5 }), (t) => ({ x: Math.sin(t * 9) > 0 ? 1 : -1, jumpHeld: true, jumpPressed: t % 0.5 < DT }),
    ]) assert.equal(live(seesaw(density), { keys, seconds: 6 }), null, `${density} ${JSON.stringify(keys)}`);
  }
});

test('a heavy weight that drops on the seesaw over the player still squashes them', () => {
  const death = live(seesaw(14, ({ ball }) => ball(4.1, 9, 1.1, 300)), { keys: (t) => ({ x: t < 1.5 ? 1 : 0 }), seconds: 4 });
  assert.equal(death?.kind, 'squash');
});

test('something heavy that is let down gently on the player squashes them, also while they run', () => {
  for (const x of [0, 1]) {
    const slab = ({ crate }) => crate(0, 1.95, 30, 0.6, 400).lockRotations(true, true);
    assert.equal(live(slab, { keys: { x } })?.kind, 'squash');
  }
});

test('running inside a loop and riding a cart with a heavy load are safe', () => {
  const loop = ({ world }) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1.2));
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * Math.PI * 2;
      world.createCollider(RAPIER.ColliderDesc.ball(0.1).setTranslation(Math.cos(t) * 1.2, Math.sin(t) * 1.2).setMass(1.5).setFriction(0.8), body);
    }
  };
  assert.equal(live(loop, { keys: { x: 1 }, seconds: 5 }), null);
  const cart = live(({ crate }) => {
    const floor = crate(0, -0.0, 8, 0.2, 80);
    floor.setTranslation({ x: 0, y: 0.1 }, true);
    const load = crate(-1, 0.8, 1, 1, 200);
    return [floor, load];
  }, { seconds: 4, each: ([floor, load], t) => {
    if (t < 1) return;
    for (const body of [floor, load]) body.setLinvel({ x: Math.min(6, (t - 1) * 6), y: body.linvel().y }, true);
  } });
  assert.equal(cart, null);
});

test('drops land on the outside of the ground, and find its slope', () => {
  const hill = [{ points: [{ x: -5, y: -5 }, { x: 5, y: -5 }, { x: 5, y: 5 }, { x: -5, y: -4 }] }];
  const at = crossing({ x: 0, y: 3 }, { x: 0, y: -3 }, hill);
  assert.ok(Math.abs(at.y - 0.5) < 1e-6);
  assert.equal(crossing({ x: 0, y: -1 }, { x: 0, y: 3 }, hill), null, 'on the way out');
  assert.ok(Math.abs(slopeUnder({ x: 0, y: 0.5 }, hill) - Math.atan(0.9)) < 0.05);
  assert.equal(slopeUnder({ x: 0, y: 3 }, hill), 0);
});
