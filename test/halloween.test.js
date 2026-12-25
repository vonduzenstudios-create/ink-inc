import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { GLOW } from '../src/core/spooks.js';
import { Fire } from '../src/fire/fire.js';
import { checkLevel } from '../src/replay/format.js';
import { Air } from '../src/weather/air.js';

const DT = 1 / 60;
const NOBODY = { strokes: [], cords: { list: [] }, glue: { patches: [], melt() {} }, eraseAlong() {} };
const ground = { color: 0, points: [{ x: -30, y: -8 }, { x: 60, y: -8 }, { x: 60, y: 0 }, { x: -30, y: 0 }] };
const plain = { id: 'haunted', spawn: { x: 0, y: 1 }, exit: { x: 58, y: 0 }, ink: { black: 1 }, bounds: { left: -30, right: 60, bottom: -8, top: 20 }, solids: [ground] };

before(loadPhysics);

function haunt(extra, { x = 0, y = 0.8, facing = 1, lights = [] } = {}) {
  const physics = createPhysics();
  const level = buildLevel({ ...plain, ...extra }, { RAPIER: physics.RAPIER, world: physics.world, physics, scene: new THREE.Scene() });
  const motor = { box: { x, y, halfWidth: 0.35, halfHeight: 0.8 }, facing };
  const eaten = [];
  const around = { hasBegun: true, lights, eat: (paths) => eaten.push(...paths), things: () => level.movers.filter(({ spook }) => !spook) };
  const run = (seconds, each = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      each(motor.box);
      level.spooks.fixedUpdate(DT, motor, around);
      physics.step(DT);
    }
  };
  return { level, motor, around, eaten, run, spook: level.spooks.list[0], end: () => physics.dispose() };
}

test('a shy ghost only comes closer behind the player’s back', () => {
  for (const [facing, comes] of [[1, false], [-1, true]]) {
    const { run, spook, level, motor, end } = haunt({ spooks: [{ kind: 'ghost', x: 9, y: 1, shy: true, speed: 3 }] }, { facing });
    run(4);
    assert.equal(spook.at.x < 2, comes, `${spook.at.x} while looking ${facing}`);
    assert.equal(level.spooks.touches(motor.box), comes);
    end();
  }
});

test('nothing haunts anyone before they begin', () => {
  const { run, spook, around, end } = haunt({ spooks: [{ x: 6, y: 1, hunts: true }] });
  around.hasBegun = false;
  run(3);
  assert.deepEqual(spook.at, { x: 6, y: 1 });
  end();
});

test('a ghost stays out of the light, unless it is bold', () => {
  for (const bold of [false, true]) {
    const { run, spook, end } = haunt({ spooks: [{ x: 8, y: 1, hunts: true, bold }] }, { lights: [{ x: 0, y: 0.8 }] });
    run(5);
    const near = Math.hypot(spook.at.x, spook.at.y - 0.8);
    assert.ok(bold ? near < 0.5 : near > GLOW - 0.15, `${near} m`);
    end();
  }
});

test('a ghost with a room stays in it, and goes home when the player leaves', () => {
  const { run, spook, motor, end } = haunt({ spooks: [{ x: 6, y: 1, hunts: true, room: [-2, 0, 10, 4] }] });
  run(1);
  assert.ok(spook.at.x < 4);
  motor.box.x = -9;
  run(6);
  assert.ok(Math.abs(spook.at.x - 6) < 0.1, `${spook.at.x}`);
  end();
});

test('a bat goes back and forth, and repeats itself', () => {
  const { run, spook, end } = haunt({ spooks: [{ kind: 'bat', x: 20, y: 6, path: [[26, 6]], speed: 3 }] });
  const places = [];
  for (let i = 0; i < 8; i++) {
    run(1);
    places.push(spook.at.x);
  }
  assert.ok(Math.max(...places) > 25 && Math.min(...places) < 21);
  assert.ok(Math.abs(places[0] - places[4]) < 0.3);
  end();
});

test('a monster waits for the player, eats what is in its way and lets who starts over get ahead', () => {
  const monster = { kind: 'monster', x: -8, y: 2.6, from: 4, speed: 5, path: [[50, 2.6]] };
  const { run, spook, level, eaten, end } = haunt({ spooks: [monster] });
  run(3);
  assert.equal(spook.at.x, -8);
  run(5, (box) => { box.x = Math.min(40, Math.max(box.x + 7 * DT, 5)); });
  assert.ok(spook.at.x > 5 && spook.at.x < 40);
  assert.ok(eaten.length > 5);
  level.spooks.reset({ x: 30, y: 0.8 });
  assert.ok(spook.at.x < 22 && spook.at.x > 19, `${spook.at.x}`);
  assert.equal(level.spooks.touches({ x: spook.at.x, y: spook.at.y }), false);
  end();
});

const gates = [{ x: 40, y: 0, h: 3, lock: 'red' }];

test('a lantern can be lit, opens its gate, and hurts nobody', () => {
  const { level, end } = haunt({ gates, fires: [{ x: 5, y: 0, out: true, lamp: 'pumpkin', lock: 'red' }] });
  const fire = new Fire({ fires: [{ x: 5, y: 0, out: true, lamp: 'pumpkin', lock: 'red' }] }, { drawing: NOBODY, movers: level.movers, getWeather: () => null, burnUp() {} });
  level.locks.hearths = fire.hearths;
  const settle = () => { for (let i = 0; i < 30; i++) level.locks.fixedUpdate(DT, null); };
  settle();
  assert.equal(level.locks.gates[0].isOpen, false);
  fire.hearths[0].out = false;
  settle();
  assert.equal(level.locks.gates[0].isOpen, true);
  let isBurned = false;
  for (let i = 0; i < 180; i++) isBurned ||= fire.burnsPlayer({ x: 5, y: 0.8, halfWidth: 0.35, halfHeight: 0.8 }, DT);
  assert.equal(isBurned, false);
  end();
});

test('a gate opens once everything with its colour has burst', () => {
  const pumpkin = (x) => ({ x, y: 0.6, r: 0.5, kind: 'pumpkin', smash: 5, lock: 'red' });
  const { level, end } = haunt({ gates, balls: [pumpkin(5), pumpkin(9)] });
  const [first, second] = level.smashable;
  for (const [burst, isOpen] of [[first, false], [second, true]]) {
    burst.gone = true;
    for (let i = 0; i < 30; i++) level.locks.fixedUpdate(DT, null);
    assert.equal(level.locks.gates[0].isOpen, isOpen);
  }
  end();
});

test('levels with impossible spooks are refused', () => {
  const page = (spook) => checkLevel({ ...plain, spooks: [{ x: 3, y: 2, ...spook }] });
  page({ kind: 'spider', path: [[3, 5]], room: [0, 0, 9, 9] });
  for (const wrong of [{ kind: 'clown' }, { speed: -1 }, { r: 90 }, { path: [['a', 2]] }, { room: [1, 2] }, { room: 'attic' }]) {
    assert.throws(() => page(wrong), JSON.stringify(wrong));
  }
});

test('strong wind stays in bounds while something heavy falls through it', () => {
  const box = (left, bottom, right, top) => ({ points: [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }] });
  // A narrow pit beside a wall, which is shut and opened again and again.
  const air = new Air([{ x: 0, y: 0, w: 12, h: 5, vx: 45 }], [box(-3, -3, 7, 1), box(9, -3, 16, 1), box(7, -3, 9, -2)]);
  let fastest = 0;
  for (let i = 0; i < 400; i++) {
    const y = 3 - (i % 40) * 0.12;
    for (const [a, b, c, d] of [[7.2, y, 8.8, y], [7.2, y - 1, 8.8, y - 1], [7.2, y - 1, 7.2, y], [8.8, y - 1, 8.8, y]]) air.block(a, b, c, d);
    air.update(DT);
    fastest = Math.max(fastest, ...air.u.map(Math.abs), ...air.v.map(Math.abs));
  }
  assert.ok(fastest <= 3 * 45 + 1e-3, `${fastest} m/s`);
});
