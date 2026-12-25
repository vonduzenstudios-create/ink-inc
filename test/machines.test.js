import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Motor } from '../src/player/motor.js';
import { checkLevel } from '../src/replay/format.js';

before(loadPhysics);

const DT = 1 / 60;
const page = {
  id: 'machines', spawn: { x: 0, y: 1 }, exit: { x: 28, y: 0 }, ink: { black: 1 }, bounds: { left: -30, right: 30, bottom: -8, top: 20 },
  solids: [{ color: 0, points: [{ x: -40, y: -8 }, { x: 40, y: -8 }, { x: 40, y: 0 }, { x: -40, y: 0 }] }],
};
const box = (x, y, density = 20) => ({ x, y, w: 1, h: 1, density, color: 0 });

/** @param player where the player stands, or null for none */
function play(extra, { player = null, input = {} } = {}) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel({ ...page, ...extra }, { RAPIER, world, physics, scene: new THREE.Scene() });
  const motor = player && new Motor({ RAPIER, world, spawn: player });
  const run = (seconds, visit = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      motor?.update(DT, { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false, ...input });
      level.locks.fixedUpdate(DT, motor);
      physics.step(DT);
      level.locks.settle();
      visit();
    }
    physics.render(1);
    level.locks.render(DT, { x: 0, y: 0 });
  };
  const at = (i = 0) => level.movers[i].body.translation();
  return { level, motor, run, at, end: () => physics.dispose() };
}

test('a belt carries what lies on it to its end, also uphill, and stays where it is', () => {
  for (const angle of [0, 0.35]) {
    const { level, run, at, end } = play({ blocks: [box(-6 * Math.cos(angle), 4 - 6 * Math.sin(angle) + 0.7)], belts: [{ x: 0, y: 4, w: 16, speed: 3, angle }] });
    run(2);
    assert.ok(at().x > -3 && at().x < 1, `${at().x}`);
    run(6);
    assert.ok(at().x > 7, `it fell off the far end: ${at().x}`);
    const { x } = level.locks.belts[0].body.translation();
    assert.ok(Math.abs(x - level.locks.belts[0].home.x) < 1e-4);
    end();
  }
});

test('the player is carried along, and can walk against a belt that is not too fast', () => {
  for (const [speed, x, goes] of [[-3, 0, -1], [-4, 1, 1], [-9, 1, -1]]) {
    const { motor, run, end } = play({ belts: [{ x: 0, y: 1, w: 50, speed }] }, { player: { x: 0, y: 1.9 }, input: { x } });
    run(2);
    assert.equal(Math.sign(motor.body.translation().x), goes, `${speed}`);
    end();
  }
});

test('a belt with a lock runs while its scale is down, or stands still then', () => {
  for (const stops of [false, true]) {
    for (const weighs of [40, 90]) {
      const { run, at, end } = play({ blocks: [box(-8, 0.8, weighs), box(0, 4.5)], scales: [{ x: -8, y: 0, needs: 60, lock: 'red' }], belts: [{ x: 2, y: 4, w: 20, speed: 3, lock: 'red', stops }] });
      run(4);
      const moved = at(1).x > 4;
      assert.equal(moved, (weighs > 60) !== stops, `${stops} ${weighs} ${at(1).x}`);
      end();
    }
  }
});

test('a wound up train takes its load along and stops where it should', () => {
  const { level, motor, run, at, end } = play({ blocks: [box(-14.2, 1.4)], keys: [{ x: 0, y: 0.8, lock: 'red' }], trains: [{ x: -10, y: 0, lock: 'red', speed: 5, to: 15 }] }, { player: { x: 0, y: 0.8 } });
  const [train] = level.locks.trains;
  run(2);
  assert.ok(Math.abs(train.head.body.translation().x + 10) < 0.1, 'it waits for the key');
  assert.ok(!train.hasLeft);
  motor.body.setTranslation({ x: -10, y: 3.6 }, true);
  run(8);
  const { x } = train.head.body.translation();
  assert.ok(x > 14.5 && x < 17, `it stopped at ${x}`);
  assert.ok(Math.abs(at().x - (x - 4.2)) < 1.2, `the load is at ${at().x}`);
  assert.ok(train.hasLeft);
  level.reset();
  run(1);
  assert.ok(Math.abs(train.head.body.translation().x + 10) < 0.1);
  end();
});

test('replays accept belts and trains, and refuse ones that make no sense', () => {
  assert.ok(checkLevel({ ...page, belts: [{ x: 0, y: 0, w: 4, speed: -2 }], trains: [{ x: 0, y: 0, lock: 'red' }] }));
  assert.throws(() => checkLevel({ ...page, belts: [{ x: 0, y: 0, w: 4, speed: 1e4 }] }));
  assert.throws(() => checkLevel({ ...page, trains: [{ x: 0, y: 0, wagons: 99 }] }));
});
