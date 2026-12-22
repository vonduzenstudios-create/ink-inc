import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { on } from '../src/core/events.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Terrain } from '../src/core/terrain.js';
import { containsPoint, signedArea } from '../src/ink/geometry.js';
import { levels } from '../src/levels/index.js';
import { playground } from '../src/levels/playground.js';
import { Player } from '../src/player/player.js';
import { levelThing } from '../src/weather/things.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const BRUSH = 0.8;

const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/** A floor whose top is at 0, from -10 to 20, on a page that ends 4 m down. */
const floor = { points: box(-12, -6, 34, 6), color: 0 };
const page = { spawn: { x: 0, y: 1 }, bounds: { left: -10, right: 20, bottom: -4, top: 12 }, ink: { black: 1, whiteout: 10 } };

before(loadPhysics);

function build(data = {}) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel({ ...page, solids: [floor], ...data }, { RAPIER, world, physics, scene: new THREE.Scene() });
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      physics.step(DT);
      level.ground.settle();
    }
  };
  step();
  return { physics, level, step };
}

const down = (x, from, to) => [{ x, y: from }, { x, y: to }];
const isSolid = ({ solids }, x, y) => solids.some(({ points }) => containsPoint(points, { x, y }));
const total = ({ solids }) => solids.reduce((sum, { points }) => sum + signedArea(points), 0);

test('erasing leaves a real hole, and costs what it takes away', () => {
  const { level } = build();
  const all = total(level);
  // Half of this dab is above the floor, where there is nothing to erase.
  const size = level.ground.sizeUnder([{ x: 5, y: 0 }], BRUSH);
  assert.ok(Math.abs(size - (Math.PI * 0.16) / 2) < 0.02, `${size}`);
  level.ground.erase([{ x: 5, y: 0 }], BRUSH);
  assert.ok(Math.abs(all - total(level) - size) < 0.01);
  assert.ok(!isSolid(level, 5, -0.3) && isSolid(level, 5, -0.5) && isSolid(level, 5.5, -0.1));
  assert.ok(level.ground.sizeUnder([{ x: 5, y: 0 }], BRUSH) < 0.005, 'nothing left there to pay for');
});

test('a crate falls into a hole under it', () => {
  const { level, step } = build({ crates: [{ x: 5, y: 0.5, size: 1, color: 0 }] });
  step(120);
  const [{ body }] = level.movers;
  assert.ok(body.isSleeping(), 'it rests');
  level.ground.erase([{ x: 4.6, y: 0.1 }, { x: 5.4, y: 0.1 }, { x: 5.4, y: -1.2 }, { x: 4.6, y: -1.2 }, { x: 4.6, y: 0.1 }], BRUSH);
  step(120);
  assert.ok(body.translation().y < -0.9, `${body.translation().y}`);
});

test('the player walks through a hole in a wall, and stops at one without', () => {
  // The wall reaches past the top of the page, which holds up what is above the hole.
  const run = (holed) => {
    const { physics, level, step } = build({ solids: [floor, { points: box(3, 0, 0.8, 14), color: 0 }] });
    const { RAPIER, world } = physics;
    const input = { x: 1, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
    const player = new Player({ RAPIER, world, scene: new THREE.Scene(), spawn: page.spawn, input: { read: () => input } });
    if (holed) {
      for (const x of [2.9, 3.4, 3.9]) level.ground.erase(down(x, 1.6, 0.3), BRUSH);
    }
    for (let i = 0; i < 120; i++) {
      player.fixedUpdate(DT);
      step();
    }
    return player.body.translation().x;
  };
  assert.ok(run(false) < 3);
  assert.ok(run(true) > 6);
});

test('a hole inside the ground leaves one outline that goes around it', () => {
  const { level } = build();
  level.ground.erase([{ x: 5, y: -2 }], BRUSH);
  level.ground.erase([{ x: 9, y: -2 }], BRUSH);
  assert.equal(level.solids.length, 1);
  assert.ok(!isSolid(level, 5, -2) && !isSolid(level, 9.1, -2.1));
  for (const x of [4, 7, 12]) assert.ok(isSolid(level, x, -2.05), `${x}`);
  assert.ok(signedArea(level.solids[0].points) > 0);
});

const across = (y) => [{ x: 5.5, y }, { x: 7.5, y }];

test('the top of a wall that is cut through falls, and its foot stays', () => {
  const { level, step } = build({ solids: [floor, { points: box(6, 0, 1, 5), color: 0 }] });
  level.ground.erase(across(1), BRUSH);
  assert.equal(level.movers.length, 1);
  assert.ok(isSolid(level, 6.5, 0.3) && !isSolid(level, 6.5, 3));
  const { body } = level.movers[0];
  const { y } = body.translation();
  step(120);
  assert.ok(body.translation().y < y - 0.7, `${body.translation().y}`);
});

test('what still hangs on the edge of the page or on other ground stays', () => {
  const { level } = build({ solids: [floor, { points: box(6, 0, 1, 14), color: 0 }, { points: box(7, 6, 3, 1), color: 0 }] });
  level.ground.erase(across(1), BRUSH);
  assert.equal(level.movers.length, 0);
  assert.ok(isSolid(level, 6.5, 3) && isSolid(level, 9, 6.5));
  // A second cut takes away what the wall hung on. The shelf beside it comes down too.
  level.ground.erase(across(9), BRUSH);
  assert.equal(level.movers.length, 2);
  assert.ok(!isSolid(level, 6.5, 3) && !isSolid(level, 9, 6.5) && isSolid(level, 6.5, 11));
});

test('no piece of a superglued wall falls, however it is cut', () => {
  const { level, step } = build({ solids: [floor, { points: box(6, 2, 1, 6), color: 0, superglue: true }] });
  level.ground.erase([{ x: 5.5, y: 6 }, { x: 7.5, y: 6 }, { x: 5.5, y: 4 }, { x: 7.5, y: 4 }], BRUSH);
  step(30);
  assert.equal(level.movers.length, 0);
  assert.ok(isSolid(level, 6.5, 2.5) && isSolid(level, 6.5, 7.5) && !isSolid(level, 6.5, 6));
});

test('every wall that floats in a level is superglued', () => {
  for (const data of [...levels, playground]) {
    const { adrift } = new Terrain({ ...data, ink: { ...data.ink, whiteout: 1 } });
    assert.deepEqual(adrift.map(({ box }) => box), [], data.name);
  }
});

test('a hilltop falls when one cut goes in at the slope and out at the cliff', () => {
  const { bounds, spawn, solids } = playground;
  const { level, step } = build({ bounds, spawn, solids });
  level.ground.erase([{ x: 7, y: 1.4 }, { x: 14.5, y: 1.4 }], BRUSH);
  assert.equal(level.movers.length, 1);
  assert.ok(!isSolid(level, 12.5, 2.5) && isSolid(level, 12.5, 0.5));
  const { body } = level.movers[0];
  const { y } = body.translation();
  step(120);
  assert.ok(body.translation().y < y - 0.6, `${body.translation().y}`);
});

test('a heavy piece that comes down on the player pushes them aside', () => {
  for (const x of [5, 5.6, 6.5, 7.4, 8]) {
    const { physics, level, step } = build({ solids: [floor, { points: box(5, 0, 3, 6), color: 0 }] });
    const { RAPIER, world } = physics;
    const input = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
    const player = new Player({ RAPIER, world, scene: new THREE.Scene(), spawn: page.spawn, input: { read: () => input } });
    for (const y of [0.35, 0.95, 1.55, 2]) level.ground.erase([{ x: 4.5, y }, { x: 8.5, y }], BRUSH);
    const [{ body }] = level.movers;
    player.body.setTranslation({ x, y: 0.85 }, true);
    const walk = (seconds) => {
      for (let i = 0; i < seconds * 60; i++) {
        player.fixedUpdate(DT);
        step();
      }
    };
    walk(2.5);
    const at = player.body.translation();
    assert.ok(body.mass() > 400 && !level.ground.holds(at) && at.y > 0.6, `${x}: ${at.x} ${at.y}`);
    const from = at.x;
    input.x = from < 6.5 ? -1 : 1;
    walk(1);
    assert.ok(Math.abs(player.body.translation().x - from) > 2, `${x}: stuck at ${from}`);
  }
});

test('a block that is cut out of the ground comes loose', () => {
  const { level, step } = build();
  level.ground.erase([{ x: 4, y: 0.2 }, { x: 4, y: -2 }, { x: 7, y: -2 }, { x: 7, y: 0.2 }], BRUSH);
  assert.equal(level.movers.length, 1);
  step(90);
  const { x, y } = level.movers[0].body.translation();
  assert.ok(Math.abs(x - 5.5) < 0.6 && y < -1.3, `${x} ${y}`);
});

const around = [{ x: 4, y: 0.2 }, { x: 4, y: -2.6 }, { x: 8, y: -2.6 }, { x: 8, y: 0.2 }];

test('a fallen block can be cut in two, and both halves are loose', () => {
  const { physics, level, step } = build();
  level.ground.erase(around, BRUSH);
  step(90);
  const [block] = level.movers;
  const { x, y } = block.body.translation();
  const mass = block.body.mass();
  const cut = down(x, y + 2, y - 2);
  const size = level.ground.sizeUnder(down(x, y + 2, y - 0.9), BRUSH);
  assert.ok(size > 0.8 * 1.5 && size < 0.8 * 2.4, `${size}`);
  level.ground.erase(cut, BRUSH);
  assert.equal(level.movers.length, 2);
  assert.equal(level.movers[0], block);
  const masses = level.movers.map(({ body }) => body.mass());
  assert.ok(masses[0] + masses[1] < mass - 0.8 * 1.5 * 45 && Math.min(...masses) > 50, `${masses} of ${mass}`);
  const sides = level.movers.map(({ body }) => Math.sign(body.worldCom().x - x));
  assert.deepEqual(sides.sort(), [-1, 1]);
  // Each half can be pushed without the other.
  for (const { body } of level.movers) body.setLinvel({ x: Math.sign(body.worldCom().x - x) * 3, y: 0 }, true);
  const before = level.movers.map(({ body }) => body.worldCom().x);
  step(10);
  level.movers.forEach(({ body }, i) => assert.ok(Math.abs(body.worldCom().x - before[i]) > 0.1));
  const bodies = physics.world.bodies.len();
  level.reset();
  assert.equal(level.movers.length, 0);
  assert.equal(physics.world.bodies.len(), bodies - 2);
});

test('a fallen block can be erased completely', () => {
  const { level, step } = build();
  level.ground.erase([{ x: 4, y: 0.2 }, { x: 4, y: -1.6 }, { x: 5.8, y: -1.6 }, { x: 5.8, y: 0.2 }], BRUSH);
  step(90);
  const [block] = level.movers;
  const { x, y } = block.body.worldCom();
  level.ground.erase([{ x: x - 0.4, y: y + 0.5 }, { x: x + 0.4, y: y + 0.5 }, { x: x + 0.4, y: y - 0.2 }, { x: x - 0.4, y: y - 0.2 }], 1.1);
  assert.ok(block.gone && level.movers.length === 1);
  step(30);
  level.reset();
  assert.equal(level.movers.length, 0);
});

test('the start, the exit, what is marked and the edge of the page can not be erased', () => {
  const { level } = build({
    exit: { x: 12, y: 0 },
    permanent: [{ x: 5, y: -1, w: 2, h: 1 }],
    solids: [floor, { points: box(15, 2, 1, 3), color: 0, permanent: true }],
  });
  const at = (x, y) => level.ground.sizeUnder([{ x, y }], 0.6);
  for (const [x, y] of [[0, -0.4], [12, -0.4], [6, -0.5], [15.5, 3], [9, -4.5], [-11, -1]]) assert.equal(at(x, y), 0, `${x} ${y}`);
  assert.ok(at(9, -0.5) > 0.2);
});

test('a level without correction fluid can not be erased', () => {
  const { level } = build({ ink: { black: 1 } });
  level.ground.erase([{ x: 5, y: 0 }], BRUSH);
  assert.ok(level.ground.sizeUnder([{ x: 5, y: 0 }], BRUSH) === 0 && isSolid(level, 5, -0.1));
});

test('restarting puts everything back, and tells about it', () => {
  const { physics, level, step } = build({ solids: [floor] });
  const bodies = physics.world.bodies.len();
  const colliders = physics.world.colliders.len();
  const { solids } = level;
  const ring = [{ x: 4, y: 0.2 }, { x: 4, y: -2 }, { x: 7, y: -2 }, { x: 7, y: 0.2 }];
  const told = [];
  const stop = on('ground', (e) => told.push(e.solids));
  level.ground.erase(ring, BRUSH);
  level.reset(); // also before the hole was open
  level.ground.erase(ring, BRUSH);
  step(20);
  level.reset();
  level.reset();
  stop();
  assert.equal(told.length, 4);
  assert.ok(told.every((list) => list === solids) && level.solids === solids);
  assert.equal(level.movers.length, 0);
  assert.equal(physics.world.bodies.len(), bodies);
  assert.equal(physics.world.colliders.len(), colliders);
  assert.ok(isSolid(level, 4, -1));
});

test('water runs into a hole, and none is lost', () => {
  const data = { ...page, solids: [floor, { points: box(4, 0, 0.5, 2), color: 0 }, { points: box(12, 0, 0.5, 2), color: 0 }], water: [{ x: 4.5, y: 1, w: 7.5 }] };
  const { level } = build(data);
  const weather = new Weather(data);
  const [pool] = weather.pools;
  const before = pool.volume;
  level.ground.erase([{ x: 8, y: -0.4 }, { x: 9, y: -0.4 }], 1);
  weather.setGround(level.solids);
  for (let i = 0; i < 600; i++) weather.update(DT, []);
  assert.ok(Math.abs(pool.volume - before) < 0.01);
  assert.ok(pool.surfaceAt(6) < 0.9 && pool.surfaceAt(8.5) < 0.9, `${pool.surfaceAt(6)}`);
  assert.ok(Math.abs(pool.surfaceAt(6) - pool.surfaceAt(8.5)) < 0.05);
});

/** Cut a block out of the ground around the playground's pond, and see how it moves in the water that runs in. */
function cutByPond(x, y, w, h) {
  const { physics, level } = build(playground);
  const weather = new Weather(playground, 20);
  const stop = on('ground', () => weather.setGround(level.solids));
  const things = () => level.movers.filter(({ gone }) => !gone).map(levelThing);
  const crates = level.movers.length;
  level.ground.erase(box(x, y, w, h).concat({ x, y }), BRUSH);
  const { body } = level.movers[crates];
  let highest = 0;
  let last = 0;
  for (let i = 0; i < 600; i++) {
    weather.update(DT, things());
    physics.step(DT);
    level.ground.settle();
    weather.flow(DT, things());
    const { x: vx, y: vy } = body.linvel();
    highest = Math.max(highest, vy);
    if (i > 480) last = Math.max(last, Math.hypot(vx, vy));
  }
  const { y: end } = body.translation();
  stop();
  physics.dispose();
  return { highest, last, y: end };
}

test('water never throws a loose piece of land about', () => {
  for (const block of [[95, -4.4, 2.8, 2.6], [92.7, -7.5, 3.6, 2.4], [95, -4.2, 2.6, 2.4]]) {
    const { highest, last } = cutByPond(...block);
    assert.ok(highest < 1.5, `${block} jumps up at ${highest} m/s`);
    assert.ok(last < 1.5, `${block} still moves at ${last} m/s`);
  }
});

test('land sinks, also in small pieces', () => {
  const { y } = cutByPond(58.6, -3.8, 2.6, 2.2);
  assert.ok(y < -3.2, `${y}`);
});
