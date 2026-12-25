import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { boxArea } from '../src/core/clip.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { openSky, SnowCover } from '../src/core/snowCover.js';
import { boardOf } from '../src/scores/rules.js';
import { snowDay } from '../src/levels/snowDay.js';

before(loadPhysics);

const box = (left, bottom, right, top) => [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }];

/** The stretches of x that snow is drawn on, to the nearest metre. */
function snowOn(cover) {
  const { array, count } = cover.group.children[0].geometry.getAttribute('position') ?? { count: 0 };
  return new Set(Array.from({ length: count }, (_, i) => Math.floor(array[i * 3])));
}

test('snow lies under the open sky, but not under a roof or on thorns', () => {
  const ground = box(0, -2, 20, 0);
  const thorns = [{ points: [{ x: 14, y: 0 }, { x: 18, y: 0 }] }];
  const snow = snowOn(new SnowCover([ground], thorns, openSky([{ points: ground }, { points: box(4, 3, 8, 4) }])));
  for (const x of [1, 2, 10, 12, 19]) assert.ok(snow.has(x), `snow at ${x}`);
  for (const x of [5, 6, 15, 16]) assert.ok(!snow.has(x), `none at ${x}`);
});

test('snow goes with the ground that is erased, and comes back with it', () => {
  const cover = new SnowCover([box(0, -2, 20, 0)]);
  cover.cut(boxArea({ x: 5, y: -1, w: 4, h: 2 }));
  assert.ok(!snowOn(cover).has(6) && snowOn(cover).has(12));
  cover.reset();
  assert.ok(snowOn(cover).has(6));
});

test('a holiday is only for looks', () => {
  const dressed = { ...snowDay, holiday: { snow: 0.7, night: true, moon: { x: 4, y: 9, r: 1 }, lights: [[[0, 8], [8, 9]]] } };
  assert.equal(boardOf(dressed), boardOf(snowDay));
  const bodies = [snowDay, dressed].map((data) => {
    const physics = createPhysics();
    const { RAPIER, world } = physics;
    const level = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
    level.look?.render(1 / 60, data.spawn);
    const count = [world.bodies.len(), world.colliders.len()];
    level.dispose();
    physics.dispose();
    return count;
  });
  assert.deepEqual(bodies[1], bodies[0]);
});
