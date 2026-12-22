import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { checkRun } from '../server/check.js';
import { appleIndexes } from '../src/core/goal.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { bookFort } from '../src/levels/bookFort.js';
import { levels } from '../src/levels/index.js';
import { teachersApple } from '../src/levels/teachersApple.js';
import { decode, encode } from '../src/replay/format.js';

const DT = 1 / 60;
const { basket } = teachersApple;

before(loadPhysics);

function build(data) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
  const step = (n) => {
    for (let i = 0; i < n; i++) physics.step(DT);
    level.checkApples(({ body }) => body.translation());
  };
  return { physics, level, step };
}

test('the exit opens once every apple lies in the basket, and locks again if one comes out', () => {
  const start = teachersApple.apples[0];
  const small = { ...start, r: 0.4 };
  const { physics, level, step } = build({ ...teachersApple, crates: [{ x: 3, y: 2, size: 1, color: 0 }], apples: [small, { ...small, x: start.x - 0.4, y: start.y + 1 }] });
  const doorway = { x: level.exit.x, y: level.exit.y };
  const apples = level.movers.slice(-2);
  step(60);
  assert.ok(!level.exit.contains(doorway), 'locked at the start');
  physics.place(apples[0].body, { x: basket.x - 0.45, y: basket.y + 0.6 });
  step(60);
  assert.ok(!level.exit.contains(doorway), 'one of two');
  physics.place(apples[1].body, { x: basket.x + 0.45, y: basket.y + 0.6 });
  step(60);
  assert.ok(level.exit.contains(doorway), 'both are in');
  physics.place(apples[1].body, { x: 3, y: 1 });
  step(1);
  assert.ok(!level.exit.contains(doorway), 'one came out');
  physics.dispose();
});

test('a level without a basket has no lock', () => {
  const { physics, level } = build({ ...teachersApple, apples: [], basket: undefined });
  assert.ok(level.exit.contains(level.exit));
  physics.dispose();
});

test('apples come after everything else that a level can move, as the score server expects', () => {
  const data = {
    ...teachersApple,
    blocks: [{ x: 1, y: 6, w: 1, h: 1, density: 40, color: 0 }],
    crates: [{ x: 3, y: 6, size: 1, color: 0 }],
    boulders: [{ x: 5, y: 6, r: 0.5, color: 0 }],
    seesaws: [{ x: 30, y: 0, length: 3, height: 1, color: 0 }],
  };
  const { physics, level } = build(data);
  const [i] = appleIndexes(data);
  assert.deepEqual(level.movers[i].home, { x: data.apples[0].x, y: data.apples[0].y });
  physics.dispose();
});

test('the score server refuses a run that left with an apple outside the basket', async () => {
  const frames = 600;
  const { name, hint, notes, ...level } = teachersApple;
  const { spawn, exit } = teachersApple;
  const still = Array(frames).fill(0);
  const track = (from, to) => still.map((_, i) => Math.round((from + ((to - from) * i) / (frames - 1)) * 100));
  const run = (x, y) => ({
    v: 1, level, share: 1, frames, ticks: frames, exit: frames - 1, clock: frames,
    player: { x: track(spawn.x, exit.x), y: track(spawn.y, exit.y + 0.8), pose: still, speed: still, ledgeX: still, ledgeY: still, climb: still, left: still, right: still },
    movers: [{ x: still.map(() => Math.round(x * 100)), y: still.map(() => Math.round(y * 100)), angle: still }],
    bodies: [], lines: [], pours: [], events: [],
  });
  const check = async (x, y) => checkRun(await decode(await encode(run(x, y))), teachersApple);
  assert.equal((await check(basket.x, basket.y + 0.6)).used, 0);
  await assert.rejects(() => check(9.8, -3.9), /basket/);
  await assert.rejects(() => check(basket.x + 2, basket.y + 0.6), /basket/);
});

test('an apple in a notch or a hole rests there, and none starts in a basket', () => {
  for (const data of levels.filter(({ apples }) => apples)) {
    const { physics, level, step } = build(data);
    const apples = appleIndexes(data).map((i) => level.movers[i]);
    step(180);
    assert.ok(!level.exit.contains(level.exit), data.name);
    for (const { body, home } of data.water ? [] : apples) {
      const { x, y } = body.translation();
      assert.ok(Math.hypot(x - home.x, y - home.y) < 0.15, `${data.name}: ${x}, ${y}`);
    }
    physics.dispose();
  }
});

test('the stack of books stands still', () => {
  const { physics, level, step } = build(bookFort);
  step(300);
  for (const { body, home } of level.movers) {
    const { x, y } = body.translation();
    assert.ok(Math.abs(x - home.x) < 0.03 && Math.abs(y - home.y) < 0.15, `${x - home.x}, ${y - home.y}`);
  }
  physics.dispose();
});
