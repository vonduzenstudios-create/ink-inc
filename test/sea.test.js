import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Motor } from '../src/player/motor.js';
import { SWIM } from '../src/player/tuning.js';
import { checkLevel } from '../src/replay/format.js';
import { levelThing } from '../src/weather/things.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const still = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
const page = {
  spawn: { x: 0, y: 1 }, exit: { x: 0, y: 0 }, bounds: { left: -20, right: 20, bottom: -8, top: 20 }, ink: { black: 1 },
  solids: [{ points: [{ x: -20, y: -10 }, { x: 20, y: -10 }, { x: 20, y: 8 }, { x: 18, y: 8 }, { x: 18, y: -6 }, { x: -18, y: -6 }, { x: -18, y: 8 }, { x: -20, y: 8 }], color: 0 }],
};
const sea = { water: [{ x: -18, y: 0, w: 36 }] };

before(loadPhysics);

function build(data) {
  const all = { ...page, ...data };
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(all, { RAPIER, world, physics, scene: new THREE.Scene() });
  const weather = all.water ? new Weather(all, 20) : null;
  const loads = () => level.movers.map(({ body }) => body);
  const step = (seconds, { motor = null, input = still, each = () => {} } = {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      if (motor) motor.diver = level.sea.isDiver;
      motor?.update(DT, input);
      weather?.update(DT, level.movers.map(levelThing));
      level.sea.fixedUpdate(DT, motor, loads);
      physics.step(DT);
      physics.render(1);
      each();
    }
  };
  const motorAt = (x, y) => new Motor({ RAPIER, world, spawn: { x, y }, isUnderWater: (at) => weather?.isUnderWater(at) ?? false, isAfloat: (body) => weather?.isAfloat(body) ?? false });
  return { physics, level, step, weather, motorAt };
}

test('a ship floats upright, is dry on deck and carries the player', () => {
  const { physics, level, step, weather, motorAt } = build({ ...sea, blocks: [{ x: 0, y: 0.6, w: 6, h: 1.8, ship: true }] });
  const { body } = level.movers[0];
  step(3);
  const motor = motorAt(0.8, body.translation().y + 1.2);
  step(5, { motor });
  assert.ok(Math.abs(body.rotation()) < 0.25, `it leans by ${body.rotation()}`);
  const { x, y } = motor.body.translation();
  assert.equal(motor.state, 'ground');
  assert.ok(!weather.isWet({ x, y: y - 0.45 }), 'dry feet');
  assert.ok(body.translation().y > -0.6, `it floats at ${body.translation().y}`);
  physics.dispose();
});

test('a cannon goes off when something burns at its fuse, and shoots a ball and the player about as far', () => {
  const landed = [];
  for (const who of ['ball', 'player']) {
    const { physics, level, step, motorAt } = build({ cannons: [{ x: -12, y: -5, angle: 0.95, power: 16, bore: 1.3 }], balls: who === 'ball' ? [{ x: -11.4, y: -4.1, r: 0.45, kind: 'cannonball' }] : [] });
    const [cannon] = level.sea.cannons;
    const motor = who === 'player' ? motorAt(-11.3, -3.4) : null;
    const { body } = motor ?? level.movers[0];
    step(1, { motor });
    assert.ok(body.translation().x < -10, `${who} stays in the barrel`);
    cannon.warm([{ x: 0, y: 0 }]);
    assert.ok(!cannon.isLit);
    cannon.warm([cannon.fuse]);
    assert.ok(cannon.isLit);
    let top = -9;
    let at = null;
    step(4, { motor, each: () => {
      const p = body.translation();
      top = Math.max(top, p.y);
      if (top > -1 && p.y < -4.5) at ??= p.x;
    } });
    assert.ok(top > -1, `${who} flies up to ${top}`);
    landed.push(at);
    physics.dispose();
  }
  assert.ok(landed.every((x) => x > -4), `${landed}`);
  assert.ok(Math.abs(landed[0] - landed[1]) < 4, `${landed}`);
});

test('a whale comes up, carries the player, and spouts them into the air', () => {
  const { physics, level, step, motorAt } = build({ ...sea, whales: [{ x: 0, y: 0.6, deep: 4, up: 4, down: 2, spout: 19 }] });
  const { body } = level.movers[0];
  step(2.4);
  assert.ok(Math.abs(body.translation().y - 0.6) < 0.05);
  const motor = motorAt(1.8, 1.5);
  let top = 0;
  step(4, { motor, each: () => (top = Math.max(top, motor.body.translation().y)) });
  assert.ok(top > 4.5, `thrown to ${top}`);
  level.reset();
  assert.ok(body.translation().y < -3);
  physics.dispose();
});

test('cannonballs beat a squid, and each takes arms away', () => {
  const { physics, level, step } = build({ squids: [{ x: 6, y: -4, r: 1.5, hits: 2, arms: [{ x: 0, y: -6, h: 6 }, { x: 2, y: -6, h: 6 }] }], balls: [{ x: -4, y: -3.4, r: 0.45, kind: 'cannonball' }] });
  const [squid] = level.sea.squids;
  const throwIt = () => {
    physics.place(level.movers[0].body, { x: 3.6, y: -3.2 });
    level.movers[0].body.setLinvel({ x: 14, y: 1 }, true);
    step(2);
  };
  step(1);
  assert.equal(squid.taken, 0);
  throwIt();
  assert.equal(squid.taken, 1);
  assert.ok(squid.arms[1].sunk > 2 && squid.arms[0].sunk === 0);
  throwIt();
  assert.ok(squid.arms[0].sunk > 2 && squid.sunk > 2);
  level.reset();
  assert.equal(squid.taken, 0);
  physics.dispose();
});

test('an arm that slams squashes who stands under it, and nobody else', () => {
  for (const [x, dies] of [[4, true], [-4, false]]) {
    const { physics, level, step, motorAt } = build({ squids: [{ x: -14, y: -4, arms: [{ x: 0, y: -6, h: 6, slams: 1, every: 1 }] }] });
    const motor = motorAt(x, -5.1);
    let harm = null;
    step(5, { motor, each: () => (harm ??= level.sea.takeHarm()) });
    assert.equal(harm?.kind === 'squash', dies);
    physics.dispose();
  }
});

test('a diving helmet lets the player swim, and leap out of the water', () => {
  const { physics, level, step, motorAt } = build({ ...sea, helmets: [{ x: 0, y: -4.5 }] });
  const motor = motorAt(0, -5.1);
  step(0.1, { motor });
  assert.ok(level.sea.isDiver);
  step(0.5, { motor, input: { ...still, jumpHeld: true, jumpPressed: false, up: true } });
  assert.ok(Math.abs(motor.body.linvel().y - SWIM.rises) < 0.2, `rises at ${motor.body.linvel().y}`);
  let top = -9;
  step(2, { motor, input: { ...still, jumpHeld: true, up: true }, each: () => (top = Math.max(top, motor.body.translation().y)) });
  assert.ok(top > 1, `leaps to ${top}`);
  step(1.5, { motor });
  const { y } = motor.body.linvel();
  assert.ok(y <= 0 && y > -SWIM.sinks - 0.1, `sinks at ${y}`);
  level.reset();
  assert.ok(!level.sea.isDiver);
  physics.dispose();
});

test('replays take the things of the sea, and refuse silly ones', () => {
  const good = { id: 'sea', time: 60, brushes: ['pen'], ...page, ...sea, cannons: [{ x: 0, y: 0 }], whales: [{ x: 0, y: 0 }], squids: [{ x: 0, y: 0, arms: [{ x: 1, y: 0, h: 5 }] }], helmets: [{ x: 1, y: 1 }], balls: [{ x: 0, y: 0, r: 0.4, kind: 'coin' }] };
  checkLevel(good);
  for (const bad of [{ cannons: [{ x: 0, y: 0, power: 900 }] }, { whales: [{ x: 0, y: 0, w: 0 }] }, { squids: [{ x: 0, y: 0, hits: 1.5 }] }, { helmets: [{ x: 'a' }] }]) assert.throws(() => checkLevel({ ...good, ...bad }));
});
