import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { thanksgivingFeast } from '../src/levels/thanksgiving/index.js';
import { box } from '../src/levels/shapes.js';
import { Motor } from '../src/player/motor.js';

before(loadPhysics);

const DT = 1 / 60;
const STILL = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
const ground = (left, right, top = 0) => ({ color: 0, points: box(left, top - 1, right, top) });
const HEARTH = { x: 0, y: 0, w: 2, out: false };

/** A level with a player in it, but nothing to draw with. `fire` is what its corn sees of a fire. */
function setup(level, fire = null) {
  const data = { solids: [ground(-50, 50)], spawn: { x: 0, y: 0.82 }, ink: {}, bounds: { left: -50, right: 50, bottom: -20, top: 60 }, ...level };
  const physics = createPhysics(data);
  const { RAPIER, world } = physics;
  const built = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
  const motor = new Motor({ RAPIER, world, spawn: data.spawn, gravity: physics.gravity });
  physics.step(DT);
  const now = { isHurt: false, start: data.spawn };
  return {
    motor, now, level: built, thing: built.movers[0],
    get at() { return motor.body.translation(); },
    where: (i = 0) => built.movers[i].body.translation(),
    run(seconds, keys = {}, each = () => {}) {
      for (let i = 0; i < seconds / DT; i++) {
        motor.update(DT, { ...STILL, ...(typeof keys === 'function' ? keys() : keys) });
        built.act(DT, { motor: now.isHurt ? null : motor, fire, ...now });
        physics.step(DT);
        each();
      }
    },
  };
}
const turkey = (x, more) => ({ x, y: 0.66, r: 0.65, w: 1.24, h: 1.3, turkey: true, ...more });
const lit = (hearth = HEARTH) => ({ hearths: [hearth], kindling: { spots: [] } });
const pot = [box(-2.4, 0.4, 2.4, 0.8), box(-2.4, 0.8, -2, 6), box(2, 0.8, 2.4, 6)].map((points) => ({ color: 0, points }));
const corn = Array.from({ length: 12 }, (_, i) => ({ x: -1.6 + (i % 6) * 0.6, y: 1.08 + Math.floor(i / 6) * 0.56, r: 0.27, kind: 'corn' }));

test('a turkey stands still, and runs from a player who comes near', () => {
  const sim = setup({ blocks: [turkey(9)] });
  sim.run(1);
  assert.ok(Math.abs(sim.where().x - 9) < 0.02, `moved to ${sim.where().x}`);
  sim.run(2, { x: 1 });
  assert.ok(sim.where().x > 12, `only at ${sim.where().x}`);
  assert.ok(sim.where().x > sim.at.x);
});

test('a turkey stops at a deep edge and at thorns, and hops up a step', () => {
  const edge = setup({ solids: [ground(-50, 14)], blocks: [turkey(9)], spawn: { x: 6, y: 0.82 } });
  edge.run(3, () => ({ x: edge.at.x < 11 ? 1 : 0 }));
  assert.ok(edge.where().x > 12 && edge.where().x < 14 && edge.where().y > 0.6, JSON.stringify(edge.where()));
  const thorny = setup({ blocks: [turkey(9)], spawn: { x: 6, y: 0.82 }, thorns: [{ points: [{ x: 14, y: 0 }, { x: 20, y: 0 }], height: 0.6 }] });
  thorny.run(3, () => ({ x: thorny.at.x < 11 ? 1 : 0 }));
  assert.ok(thorny.where().x > 12 && thorny.where().x < 14, `at ${thorny.where().x}`);
  const step = setup({ solids: [ground(-50, 50), { color: 0, points: box(13, 0, 50, 0.6) }], blocks: [turkey(9)], spawn: { x: 6, y: 0.82 } });
  step.run(2.5, { x: 1 });
  assert.ok(step.where().x > 14 && step.where().y > 1.1, JSON.stringify(step.where()));
});

test('whoever stands on a turkey rides it through thorns, and it waits near them after they died', () => {
  const thorns = [{ points: [{ x: 4, y: 0 }, { x: 12, y: 0 }], height: 0.6 }];
  const sim = setup({ blocks: [turkey(0, { also: 20 })], spawn: { x: 0, y: 2.2 }, thorns });
  sim.run(3.5);
  assert.ok(sim.where().x > 13, `at ${sim.where().x}`);
  assert.ok(Math.abs(sim.at.x - sim.where().x) < 0.7 && sim.at.y > 1.8, 'the rider fell off');
  sim.now.isHurt = true;
  sim.run(0.1);
  assert.ok(Math.abs(sim.where().x) < 0.1, 'near the start');
  const far = setup({ blocks: [turkey(0, { also: 20 })], spawn: { x: 0, y: 2.2 }, thorns });
  far.run(3.5);
  Object.assign(far.now, { isHurt: true, start: { x: 18, y: 0.82 } });
  far.run(0.1);
  assert.ok(Math.abs(far.where().x - 20) < 0.1, 'near the bookmark');
});

test('corn pops over a fire, takes more room and lifts what lies on it', () => {
  const sim = setup({ solids: [ground(-50, 50), ...pot], spawn: { x: 20, y: 0.82 }, balls: corn, blocks: [{ x: 0, y: 2.7, w: 3.8, h: 1.3, density: 6, color: 0, friction: 0.05 }] }, lit());
  const kernels = sim.level.movers.filter((mover) => mover.corn);
  const lid = sim.level.movers.find((mover) => !mover.corn);
  assert.equal(kernels.length, 12);
  sim.run(9);
  assert.ok(kernels.every(({ isPopped, r }) => isPopped && Math.abs(r - 0.27 * 2.15) < 1e-6));
  assert.ok(lid.body.translation().y > 4, `lifted to ${lid.body.translation().y}`);
  sim.level.reset();
  assert.ok(kernels.every(({ isPopped, r }) => !isPopped && r === 0.27), 'raw again');
});

test('corn stays raw over a stove that is out, and pops beside something that burns', () => {
  const cold = setup({ balls: [{ x: 0, y: 0.28, r: 0.27, kind: 'corn' }], spawn: { x: 20, y: 0.82 } }, lit({ ...HEARTH, out: true }));
  cold.run(5);
  assert.ok(!cold.thing.isPopped);
  const beside = setup({ balls: [{ x: 0, y: 0.28, r: 0.27, kind: 'corn' }], spawn: { x: 20, y: 0.82 } }, { hearths: [], kindling: { spots: [{ x: 0.5, y: 0, age: 0.2 }] } });
  beside.run(1.5);
  assert.ok(beside.thing.isPopped);
});

test('a leaf hangs still, sinks slowly under the player and is back once they died', () => {
  const sim = setup({ blocks: [{ x: 0, y: 30, w: 4, h: 0.34, leaf: true }], spawn: { x: 8, y: 0.82 } });
  sim.run(2);
  assert.ok(Math.abs(sim.where().y - 30) < 0.01);
  sim.motor.body.setTranslation({ x: 0, y: 31.1 }, true);
  sim.run(3);
  const { y } = sim.where();
  assert.ok(y < 26 && y > 21, `at ${y}`);
  assert.ok(sim.at.y - y < 1.2 && sim.at.y > y, 'the rider is still on it');
  sim.now.isHurt = true;
  sim.run(0.1);
  assert.ok(Math.abs(sim.where().y - 30) < 0.05);
});

test('a parade balloon carries the player to its end, and waits for its key', () => {
  const balloon = { x: 0, y: 5, w: 10, h: 4, parade: 'turkey', speed: 4, to: 16 };
  const sim = setup({ blocks: [balloon], spawn: { x: 0, y: 7.9 } });
  sim.run(8);
  const { x } = sim.where();
  sim.run(1);
  assert.ok(x > 16 && x < 21 && Math.abs(sim.where().x - x) < 0.3, `at ${x}`);
  assert.ok(Math.abs(sim.at.x - sim.where().x) < 1 && sim.at.y > 7, 'the rider fell off');
  const tied = setup({ blocks: [{ ...balloon, lock: 'red' }], spawn: { x: 0, y: 7.9 }, keys: [{ x: 40, y: 1, lock: 'red' }] });
  tied.run(3);
  assert.ok(Math.abs(tied.where().x) < 0.1, `left without the key, to ${tied.where().x}`);
});

// Piles of round things may settle.
test('nothing in the Thanksgiving levels moves by itself', () => {
  for (const level of thanksgivingFeast.levels) {
    const sim = setup(level, { hearths: level.fires?.map((fire) => ({ out: false, ...fire })) ?? [], kindling: { spots: [] } });
    const from = sim.level.movers.map((mover) => ({ ...mover.body.translation() }));
    sim.run(4);
    sim.level.movers.forEach(({ outline }, i) => {
      const far = Math.hypot(sim.where(i).x - from[i].x, sim.where(i).y - from[i].y);
      assert.ok(far < (outline.length > 10 ? 0.7 : 0.45), `${level.id}: ${i} moved ${far.toFixed(2)}`);
    });
  }
});
