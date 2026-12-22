import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { areaFrom, sizeOf } from '../src/core/clip.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Terrain } from '../src/core/terrain.js';
import { bandsOf, creaseOf, endsAlong, foldArea, toFlat, toNow } from '../src/fold/crease.js';
import { foldedPage } from '../src/levels/foldedPage.js';

before(loadPhysics);

const gap = { axis: 'x', a: 6.9, b: 21.2 }; // folds the first pit away

test('a place on the page is found again after folding', () => {
  for (const crease of [gap, { axis: 'y', a: 2, b: 8 }]) {
    for (const p of [{ x: 1, y: 1 }, { x: 30, y: 9 }]) assert.deepEqual(toFlat(crease, toNow(crease, p)), p);
  }
  assert.equal(toNow(gap, { x: 10, y: 0 }), null);
  assert.ok(Math.abs(toNow(gap, { x: 22.2, y: 0 }).x - 7.9) < 1e-9);
});

test('a fold stops at what must stay, and takes along whole what it is started on', () => {
  const kept = [{ from: 4, to: 5 }];
  assert.deepEqual(creaseOf('x', 20, 1, kept), { axis: 'x', a: 5, b: 20, way: -1 });
  assert.deepEqual(creaseOf('x', 1, 20, kept), { axis: 'x', a: 1, b: 4, way: 1 });
  assert.deepEqual(creaseOf('x', 4.5, 1.5, kept), { axis: 'x', a: 1, b: 4, way: -1 });
});

test('folding ground takes out just the part in the fold', () => {
  const area = areaFrom([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 1 }, { x: 0, y: 1 }]);
  const pieces = foldArea({ axis: 'x', a: 2, b: 5 }, area);
  assert.equal(pieces.length, 1);
  assert.ok(Math.abs(sizeOf(pieces[0]) - 7) < 1e-6);
});

test('ground that ends at the crease is found', () => {
  const step = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 3 }, { x: 0, y: 3 }];
  assert.deepEqual(endsAlong({ axis: 'x', a: 2 }, [step]), [{ from: 0, to: 3, side: -1 }]);
  assert.deepEqual(endsAlong({ axis: 'y', a: 3 }, [step]), [{ from: 0, to: 2, side: -1 }]);
});

test('the bands of a half made fold join up', () => {
  const [low, ridge, high] = bandsOf({ from: 3, to: 4 }, { from: 3, to: 9 });
  assert.equal(low.to, ridge.from);
  assert.equal(ridge.at + (ridge.to - ridge.from) * ridge.scale, high.at);
  assert.equal(bandsOf({ from: 3, to: 3 }, { from: 3, to: 9 }).length, 2);
});

test('the ground is solid where it was folded to, and open again after', () => {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(foldedPage, { RAPIER, world, physics, scene: new THREE.Scene() });
  const { points } = level.solids[0];
  const floorAt = (x) => {
    physics.step(1 / 60);
    const hit = world.castRay(new RAPIER.Ray({ x, y: 1.5 }, { x: 0, y: -1 }), 20, true);
    return 1.5 - hit.timeOfImpact;
  };
  assert.ok(Math.abs(floorAt(12) + 2) < 0.01, 'the pit');
  level.ground.refold((area) => foldArea(gap, area));
  assert.ok(Math.abs(floorAt(12)) < 0.01, 'the far side');
  assert.ok(level.ground.holds({ x: 12, y: -1 }));
  level.ground.refold(null);
  assert.ok(Math.abs(floorAt(12) + 2) < 0.01, 'the pit again');
  assert.equal(level.solids[0].points, points);
  physics.dispose();
});

test('nothing on the page to try out folding floats without superglue', () => {
  assert.deepEqual(new Terrain({ ...foldedPage, ink: { whiteout: 1 } }).adrift, []);
});
