import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { Gravity } from '../src/core/gravity.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { levels } from '../src/levels/index.js';
import { on, world as planet } from '../src/levels/space/kit.js';
import { Motor } from '../src/player/motor.js';

before(loadPhysics);

const DT = 1 / 60;
const STILL = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
const floor = { color: 0, points: [{ x: -50, y: -1 }, { x: 50, y: -1 }, { x: 50, y: 0 }, { x: -50, y: 0 }] };

/** A level with a player in it, but nothing to draw with. */
function setup(level) {
  const data = { solids: [], spawn: { x: 0, y: 0.82 }, ink: {}, bounds: { left: -50, right: 50, bottom: -50, top: 50 }, ...level };
  const physics = createPhysics(data);
  const { RAPIER, world } = physics;
  const built = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
  const motor = new Motor({ RAPIER, world, spawn: data.spawn, gravity: physics.gravity });
  physics.step(DT);
  const sim = {
    motor, physics, level: built,
    get at() { return motor.body.translation(); },
    run(seconds, keys = {}, each = () => {}) {
      for (let i = 0; i < seconds / DT; i++) {
        motor.update(DT, { ...STILL, ...keys, jumpPressed: i === 0 && Boolean(keys.jumpHeld) });
        for (const { ship } of built.ships) ship.fly(DT, motor);
        physics.step(DT);
        each();
      }
    },
  };
  return sim;
}

/** How high a full jump goes from where they stand, along their own up. */
function jump(sim) {
  sim.run(0.5);
  const from = sim.motor.toOwn(sim.at).y;
  let most = 0;
  const { turn } = sim.motor;
  sim.run(2.6, { jumpHeld: true }, () => { most = Math.max(most, sim.at.x * -Math.sin(turn) + sim.at.y * Math.cos(turn) - from); });
  return most;
}

test('a jump on the moon goes as much higher as everything is lighter', () => {
  const [earth, moon] = [setup({ solids: [floor] }), setup({ solids: [floor], gravity: 0.35 })].map(jump);
  assert.ok(Math.abs(moon / earth - 1 / 0.35) < 0.35, `${earth} and ${moon}`);
});

test('the player walks all the way around a planet, on their feet, and back to where they were', () => {
  const one = planet(3, -7, 6);
  const sim = setup({ solids: [one.solid], planets: [one.planet], spawn: on(one, 0, 0.82) });
  sim.run(0.5);
  let turned = 0;
  let last = sim.motor.turn;
  let far = 0;
  let steps = 0;
  sim.run(7.5, { x: 1 }, () => {
    turned += Math.atan2(Math.sin(sim.motor.turn - last), Math.cos(sim.motor.turn - last));
    last = sim.motor.turn;
    far = Math.max(far, Math.abs(Math.hypot(sim.at.x - 3, sim.at.y + 7) - 6.8));
    if (sim.motor.state === 'ground') steps++;
  });
  assert.ok(turned < -Math.PI * 2, `turned ${turned}`);
  assert.ok(far < 0.12, `off the ground by ${far}`);
  assert.ok(steps > 440, `on the ground for ${steps} steps`);
});

test('right is right on the screen, also under a planet', () => {
  const one = planet(0, 0, 6);
  const sim = setup({ solids: [one.solid], planets: [one.planet], spawn: on(one, 180, 0.82) });
  sim.run(0.5);
  assert.ok(Math.abs(Math.abs(sim.motor.turn) - Math.PI) < 0.01);
  sim.run(0.3, { x: 1 });
  assert.ok(sim.at.x > 1, `at ${sim.at.x}`);
});

test('loose things fall to the nearest planet, from below as well', () => {
  const [a, b] = [planet(0, 0, 5), planet(20, 0, 5)];
  const crate = (at) => ({ ...at, size: 1, color: 0 });
  const sim = setup({ solids: [a.solid, b.solid], planets: [a.planet, b.planet], spawn: on(a, 0, 0.82), crates: [crate(on(a, 180, 3)), crate(on(b, 90, 3))] });
  sim.run(4);
  const [low, right] = sim.level.movers.map(({ body }) => body.translation());
  assert.ok(Math.abs(Math.hypot(low.x, low.y) - 5.5) < 0.15 && low.y < -5, `${low.x}, ${low.y}`);
  assert.ok(Math.abs(Math.hypot(right.x - 20, right.y) - 5.5) < 0.15 && right.x > 25, `${right.x}, ${right.y}`);
});

test('a leap from one planet lands on the feet on the next one', () => {
  const [a, b] = [planet(0, 0, 5), planet(0, 15, 5)];
  const sim = setup({ solids: [a.solid, b.solid], planets: [a.planet, b.planet], spawn: on(a, 0, 0.82) });
  sim.run(0.5);
  sim.run(3, { jumpHeld: true });
  assert.ok(sim.at.y > 8, `at ${sim.at.y}`);
  assert.equal(sim.motor.state, 'ground');
  assert.ok(Math.abs(Math.abs(sim.motor.turn) - Math.PI) < 0.05);
});

test('in a zone things fall its way, and the ceiling is a floor', () => {
  const ceiling = { color: 0, points: [{ x: -50, y: 8 }, { x: 50, y: 8 }, { x: 50, y: 9 }, { x: -50, y: 9 }] };
  const sim = setup({ solids: [floor, ceiling], zones: [{ x: -10, y: 0, w: 20, h: 8, way: 'up' }] });
  sim.run(2);
  assert.equal(sim.motor.state, 'ground');
  assert.ok(Math.abs(sim.at.y - 7.2) < 0.05, `at ${sim.at.y}`);
  assert.ok(Math.abs(jump(sim) - 5) < 1);
});

test('a ledge on the side of a planet can be climbed', () => {
  const one = planet(0, 0, 8);
  const wall = { color: 0, superglue: true, points: [{ x: 7.5, y: -4 }, { x: 10.8, y: -4 }, { x: 10.8, y: -2.6 }, { x: 7, y: -2.6 }] };
  const sim = setup({ solids: [one.solid, wall], planets: [one.planet], spawn: on(one, 80, 0.82) });
  sim.run(0.3);
  sim.run(0.6, { x: 1 });
  for (let i = 0; i < 6 && sim.at.y > -3; i++) sim.run(0.9, { x: 1, jumpHeld: true });
  assert.ok(sim.at.y < -2.6, `at ${sim.at.x}, ${sim.at.y}`);
});

test('a black hole draws things in, and gives them back when the page starts over', () => {
  const sim = setup({ solids: [floor], gravity: 0.3, holes: [{ x: 10, y: 8, r: 2, pull: 1.5, reach: 14 }], crates: [{ x: 5, y: 0.5, size: 1, color: 0 }] });
  const [hole] = sim.level.holes;
  const [{ body }] = sim.level.movers;
  sim.run(6, {}, () => hole.update(sim.level.movers));
  assert.equal(body.isEnabled(), false);
  sim.level.reset();
  assert.ok(body.isEnabled() && Math.abs(body.translation().x - 5) < 0.01);
});

test('meteors come down on time, in the same place, and go off', () => {
  const sim = setup({ solids: [floor], meteors: [{ x: -5, y: 20, r: 0.8, vx: 5, vy: -15, every: 3, after: 1 }] });
  const bangs = [];
  let time = 0;
  sim.run(9, {}, () => sim.level.meteors.update(DT, sim.level.movers, ({ x }) => bangs.push([(time), x]), (time += DT)));
  assert.equal(bangs.length, 3);
  assert.ok(Math.abs(bangs[1][0] - bangs[0][0] - 3) < 0.05 && Math.abs(bangs[0][1] - bangs[2][1]) < 0.1, `${bangs}`);
});

test('a ship climbs once it is lit, drifts to where its rider stands, and holds its height', () => {
  const sim = setup({ solids: [floor], gravity: 0.35, spawn: { x: 0, y: 1.5 }, ships: [{ x: 0, y: 0, top: 20 }] });
  sim.run(1);
  const [{ ship, body }] = sim.level.ships;
  assert.ok(Math.abs(body.translation().y) < 0.05);
  ship.warm([{ x: 0.5, y: 0.1 }]);
  sim.run(3);
  assert.equal(sim.motor.state, 'ground');
  assert.ok(body.translation().y > 10 && Math.abs(body.translation().x) < 0.6, `${body.translation().x}`);
  sim.run(1.2, { x: 1 });
  assert.ok(body.translation().x > 1.2, `${body.translation().x}`);
  sim.run(5);
  assert.ok(Math.abs(body.translation().y - 20) < 0.5, `${body.translation().y}`);
});

test('a page like most knows nothing of all this', () => {
  assert.deepEqual(new Gravity({}).at({ x: 3, y: 4 }), { x: 0, y: -20 });
  assert.equal(createPhysics({}).world.gravity.y, -20);
});

test('nobody has to turn back in a room where things fall up: right stays right while the key is held', () => {
  const sim = setup({ solids: [floor, { color: 0, points: [{ x: -50, y: 6 }, { x: 50, y: 6 }, { x: 50, y: 7 }, { x: -50, y: 7 }] }], zones: [{ x: 3, y: -1, w: 40, h: 8, way: 'up', pull: 0.6 }] });
  sim.run(3, { x: 1 });
  assert.ok(sim.at.y > 5, `at ${sim.at.y}`);
  assert.ok(sim.at.x > 14, `at ${sim.at.x}`);
});

test('up and down walk along a wall that things fall to', () => {
  const sim = setup({ solids: [{ color: 0, points: [{ x: 5, y: -20 }, { x: 6, y: -20 }, { x: 6, y: 20 }, { x: 5, y: 20 }] }], zones: [{ x: -5, y: -20, w: 10, h: 40, way: 'right', pull: 0.6 }], spawn: { x: 4.2, y: 0 } });
  sim.run(1);
  sim.run(1, { up: true });
  assert.ok(sim.at.y > 4, `at ${sim.at.y}`);
  sim.run(2, { down: true });
  assert.ok(sim.at.y < -3, `at ${sim.at.y}`);
});

test('a drawing in a room where things fall up lies at the ceiling, also one of many parts', () => {
  const sim = setup({ solids: [floor, { color: 0, points: [{ x: -50, y: 6 }, { x: 50, y: 6 }, { x: 50, y: 7 }, { x: -50, y: 7 }] }], zones: [{ x: -50, y: 0, w: 100, h: 6, way: 'up', pull: 0.6 }] });
  const { RAPIER, world } = sim.physics;
  // Like a stroke: many parts without a density, and the mass set by itself.
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(10, 3).setAdditionalMassProperties(40, { x: 0, y: 0 }, 100));
  for (let i = -3; i <= 3; i++) world.createCollider(RAPIER.ColliderDesc.ball(0.1).setTranslation(i, 0).setDensity(0), body);
  sim.run(3);
  assert.ok(body.translation().y > 5.7, `at ${body.translation().y}`);
});

test('pages where things fall different ways have nothing that only knows one way down', () => {
  for (const { id, planets, zones, ink, brushes, tilt, water } of levels) {
    if (!planets && !zones) continue;
    assert.ok(!tilt && !water && !brushes.includes('fineTip'), id);
    assert.deepEqual(Object.keys(ink).filter((kind) => !['black', 'whiteout'].includes(kind)), [], id);
  }
});
