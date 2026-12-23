import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Stain } from '../src/core/stain.js';
import { Thorns } from '../src/core/thorns.js';
import { gradeFor } from '../src/game/grade.js';
import { Progress } from '../src/game/progress.js';
import { signedArea } from '../src/ink/geometry.js';
import { BRUSHES } from '../src/ink/inks.js';
import { Pen } from '../src/ink/pen.js';
import { chapters, levels } from '../src/levels/index.js';

before(loadPhysics);

test('grades follow the points', () => {
  const grades = [1500, 1000, 999, 700, 699, 400, 399, 0].map((points) => gradeFor(points).grade);
  assert.deepEqual(grades, ['S', 'S', 'A', 'A', 'B', 'B', 'C', 'C']);
});

test('only a better run replaces the best one, and it survives a reload', () => {
  const saved = new Map();
  const storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  const progress = new Progress(storage);
  assert.equal(progress.best('a'), null);
  assert.equal(progress.record('a', 600), true);
  assert.equal(progress.record('a', 400), false);
  assert.equal(new Progress(storage).best('a'), 600);
  storage.setItem('ink-inc.best-scores', 'not json');
  assert.equal(new Progress(storage).best('a'), null);
});

test('a best run from before time counted keeps its points for ink', () => {
  const storage = { getItem: (k) => (k === 'ink-inc.best' ? '{"a":0.834}' : null), setItem() {} };
  const progress = new Progress(storage);
  assert.equal(progress.best('a'), 834);
  assert.equal(progress.record('a', 900), true);
});

test('every level gives time', () => {
  for (const { name, time } of levels) assert.ok(Number.isInteger(time) && time > 0, name);
});

test('every level has its own id', () => {
  assert.equal(new Set(levels.map(({ id }) => id)).size, levels.length);
});

test('each chapter after the first brings one new thing, in its first level, and nothing comes earlier', () => {
  const thingsIn = ({ ink, brushes, tilt, fires, paper }) => [
    ...Object.keys(ink).filter((id) => id !== 'black'),
    ...brushes,
    ...(tilt ? ['tilt'] : []),
    ...(fires || paper ? ['fire'] : []),
  ];
  const known = new Set(['pen']);
  chapters.forEach((chapter, i) => {
    chapter.levels.forEach((level, k) => {
      const fresh = thingsIn(level).filter((thing) => !known.has(thing));
      const isNew = k === 0 && i > 0 && i < chapters.length - 1;
      assert.equal(fresh.length, isNew ? 1 : 0, `${level.name}: ${fresh}`);
      for (const thing of fresh) known.add(thing);
    });
  });
});

for (const data of levels) {
  test(`${data.name}: the start is clear and the exit stands on the ground`, () => {
    for (const { points } of data.solids) assert.ok(signedArea(points) > 0, 'outlines run counter-clockwise');
    const physics = createPhysics();
    const { RAPIER, world } = physics;
    const level = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
    physics.step(1 / 60);
    const body = new RAPIER.Cuboid(0.25, 0.79);
    assert.equal(world.intersectionWithShape(data.spawn, 0, body), null, 'start');
    const down = new RAPIER.Ray({ x: data.exit.x, y: data.exit.y + 1 }, { x: 0, y: -1 });
    assert.ok(Math.abs(world.castRay(down, 2, true).timeOfImpact - 1) < 0.01, 'exit');
    assert.ok(!level.thorns.some((bed) => bed.hurts({ x: data.exit.x, y: data.exit.y })), 'exit thorns');
    physics.dispose();
  });
}

test('thorns hurt feet up to near their tips', () => {
  const bed = new Thorns({ points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], height: 0.6 });
  assert.ok(bed.hurts({ x: 5, y: BRUSHES.pen.width }), 'on a line or in a loop that lies on the ground');
  assert.ok(!bed.hurts({ x: 5, y: 0.55 }), 'on something that holds them above the tips');
  assert.ok(!bed.hurts({ x: 11, y: 0 }), 'beside the bed');
});

test('the pen stops at coffee, also with a filter that looks at bodies', () => {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const stain = new Stain({ x: 2, y: -2, w: 4, h: 4 }, { RAPIER, world });
  physics.step(1 / 60);
  const pen = new Pen(physics, 0.18);
  const blocks = (collider) => collider.parent()?.handle !== undefined;
  const end = pen.move({ x: 0, y: 0 }, { x: 8, y: 0 }, blocks).at(-1);
  assert.ok(end.x > 1.5 && end.x < 2.2, `stopped at ${end.x}`);
  assert.equal(pen.findStart({ x: 4, y: 0 }, blocks), null);
  assert.ok(stain.collider.isSensor(), 'the player passes through');
});
