import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { levels } from '../src/levels/index.js';
import { playground } from '../src/levels/playground.js';
import { checkLevel, decode, encode } from '../src/replay/format.js';
import { Air, airOf } from '../src/weather/air.js';
import { levelThing } from '../src/weather/things.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const page = {
  spawn: { x: 0, y: 1 }, bounds: { left: -20, right: 20, bottom: -4, top: 14 }, ink: { black: 1 },
  solids: [{ points: [{ x: -20, y: -6 }, { x: 20, y: -6 }, { x: 20, y: 0 }, { x: -20, y: 0 }], color: 0 }],
};

before(loadPhysics);

function build(data) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel({ ...page, ...data }, { RAPIER, world, physics, scene: new THREE.Scene() });
  const step = (seconds, visit = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      physics.step(DT);
      visit();
    }
  };
  return { physics, level, step };
}

test('rubber balls bounce high, beach balls less, and bowling balls hardly', () => {
  const heights = ['rubber', 'beach', 'bowling'].map((kind) => {
    const { physics, level, step } = build({ balls: [{ x: 0, y: 4, r: 0.5, kind }] });
    const { body } = level.movers[0];
    step(0.7); // it has landed by then
    let top = 0;
    step(1, () => (top = Math.max(top, body.translation().y - 0.5)));
    physics.dispose();
    return top;
  });
  assert.ok(heights[0] > 1.8 && heights[0] < 3.5, `${heights}`);
  assert.ok(heights[1] < heights[0] && heights[1] > 1, `${heights}`);
  assert.ok(heights[2] < 0.3, `${heights}`);
});

test('a swing swings on its nail, and starts over where it began', () => {
  const { physics, level, step } = build({ swings: [{ x: 0, y: 8, length: 5, r: 0.8, angle: 0.7 }, { x: 10, y: 8, length: 5, seat: 2 }] });
  const [ball, seat] = level.movers;
  let least = 1;
  step(3, () => (least = Math.min(least, ball.body.rotation())));
  assert.ok(least < -0.5, `it only got to ${least}`);
  const { x, y } = ball.body.translation();
  assert.ok(Math.hypot(x, y - 8) < 0.02, 'the nail holds');
  assert.ok(Math.abs(seat.body.rotation()) < 0.01);
  level.reset();
  assert.ok(Math.abs(ball.body.rotation() - 0.7) < 1e-5 && ball.body.angvel() === 0);
  physics.dispose();
});

test('wind from either side turns a pinwheel the same way', () => {
  const spins = [9, -9].map((vx) => {
    const { physics, level, step } = build({ pinwheels: [{ x: 0, y: 4, r: 1.5 }] });
    const weather = new Weather({ ...page, winds: [{ x: -12, y: 0, w: 24, h: 10, vx }] }, 20);
    step(6, () => weather.update(DT, level.movers.map(levelThing)));
    const spin = level.movers[0].body.angvel();
    physics.dispose();
    return spin;
  });
  assert.ok(Math.abs(spins[0]) > 0.5 && Math.abs(spins[1]) > 0.5 && spins[0] * spins[1] > 0, `${spins}`);
});

test('everything in the playground stands still until someone plays with it', () => {
  const { physics, level, step } = build(playground);
  const loose = level.movers.filter(({ outline }) => outline.length !== 12); // the pinwheels may turn
  const before = loose.map(({ body }) => ({ ...body.translation(), angle: body.rotation() }));
  step(10);
  loose.forEach(({ body, material }, i) => {
    const { x, y } = body.translation();
    const moved = Math.hypot(x - before[i].x, y - before[i].y) + Math.abs(body.rotation() - before[i].angle);
    // What stands on a seesaw settles on it, and the beach ball in the draught falls without wind.
    const isFree = (before[i].x < -73 && before[i].x > -75) || [27, 28.7, -32.3].some((at) => Math.abs(before[i].x - at) < 0.1);
    assert.ok(isFree || moved < 0.12, `${material} at ${before[i].x.toFixed(1)} moved ${moved.toFixed(2)}`);
  });
  physics.dispose();
});

test('winds of one level share their air, unless they are very far apart', () => {
  const wind = { x: 0, y: 0, w: 10, h: 8, vx: 9 };
  assert.ok(airOf([wind, { ...wind, x: 40 }], []) instanceof Air);
  for (const { winds } of levels) if (winds) assert.ok(airOf(winds, []) instanceof Air);
  const apart = airOf([wind, { ...wind, x: 120, vx: -9 }], []);
  for (let i = 0; i < 60; i++) apart.update(DT);
  assert.ok(apart.at(5, 4).x > 5 && apart.at(125, 4).x < -5);
  assert.deepEqual(apart.at(60, 4), { x: 0, y: 0 });
});

test('replays keep every toy, and refuse broken ones', async () => {
  const { name, hint, ...level } = playground;
  const still = Array(10).fill(0);
  const run = (changes) => ({
    v: 1, level: { ...level, ink: { black: 1 }, exit: { x: 0, y: 0 }, ...changes }, share: 1, frames: 10, ticks: 10, exit: 9, clock: 10,
    player: { x: still, y: still, pose: still, speed: still, ledgeX: still, ledgeY: still, climb: still, left: still, right: still },
    movers: [], bodies: [], lines: [], pours: [], events: [],
  });
  const saved = (await decode(await encode(run({})))).level;
  for (const kind of ['blocks', 'balls', 'swings', 'pinwheels']) assert.deepEqual(saved[kind], JSON.parse(JSON.stringify(playground[kind])));
  for (const broken of [{ balls: [{ x: 0, y: 0, r: 1, kind: 'toString' }] }, { swings: [{ x: 0, y: 0, length: 3 }] }, { blocks: [{ x: 0, y: 0, w: 1, h: 2, pips: [9, 1] }] }]) {
    await assert.rejects(async () => decode(await encode(run(broken))));
  }
});

test('Christmas trees light up once the exit is open, and holiday things fall like plain ones', () => {
  const { physics, level, step } = build({
    exit: { x: 8, y: 0 }, basket: { x: -8, y: 0, w: 3, h: 1.5 }, trees: [{ x: 0, y: 0, h: 12 }],
    blocks: [{ x: 3, y: 1, w: 0.5, h: 2, density: 20, color: 0xffffff, candy: true }, { x: 5, y: 1, w: 1, h: 1, density: 20, color: 0xb5713a, ginger: true }],
    apples: [{ x: -4, y: 3, r: 0.5, bauble: true, color: 0x4f8fd8 }],
  });
  const apple = level.movers[2];
  const at = ({ body }) => body.translation();
  const colors = () => level.root.children.flatMap(({ children }) => children).map(({ material }) => material?.uniforms?.color?.value.getHexString()).join();
  step(1);
  assert.ok(Math.abs(at(apple).y - 0.5) < 0.05);
  level.checkApples(at);
  const dark = colors();
  physics.place(apple.body, { x: -8, y: 0.6 });
  level.checkApples(at);
  assert.ok(!level.exit.locked);
  assert.notEqual(colors(), dark);
  physics.dispose();
});

test('a hanging frame counts ornaments inside it, and has no floor to hold them', () => {
  const { physics, level, step } = build({ exit: { x: 8, y: 0 }, basket: { x: 0, y: 3, w: 3, h: 2, hang: true }, apples: [{ x: 0, y: 4, r: 0.4, bauble: true }] });
  const { body } = level.movers[0];
  const at = ({ body }) => body.translation();
  level.checkApples(at);
  assert.ok(!level.exit.locked);
  step(2);
  assert.ok(Math.abs(body.translation().y - 0.4) < 0.05);
  level.checkApples(at);
  assert.ok(level.exit.locked);
  physics.dispose();
});

test('a Ferris wheel stands still until one side is heavier, and then turns that side down', () => {
  const wheel = { x: 0, y: 7.7, r: 5.4, seats: 6 };
  const calm = build({ wheels: [wheel] });
  calm.step(5);
  assert.ok(Math.abs(calm.level.movers[0].body.rotation()) < 0.05, 'empty, it stays as it is');
  calm.physics.dispose();

  const { physics, level, step } = build({ wheels: [wheel], blocks: [{ x: 4.68, y: 9, w: 1, h: 0.9, density: 90, color: 0 }] });
  const block = level.movers[0].body;
  step(12);
  const { x, y } = block.translation();
  assert.ok(Math.abs(x) < 1.6 && y < 1.6 && y > 0.5, `the load has gone down to the lowest place: ${x}, ${y}`);
  level.reset();
  assert.ok(Math.abs(level.movers[1].body.rotation()) < 1e-6, 'and starts again as it was');
  physics.dispose();
});

test('a page with nothing to draw with is a good level only if it can be tipped', () => {
  const bare = { ...page, id: 'bare', exit: { x: 4, y: 0 }, ink: {} };
  assert.throws(() => checkLevel(bare), /level/);
  assert.doesNotThrow(() => checkLevel({ ...bare, tilt: {} }));
});
