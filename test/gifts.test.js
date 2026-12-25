import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { basketsOf, isDelivered } from '../src/core/goal.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { box } from '../src/levels/shapes.js';
import { Drafts } from '../src/weather/drafts.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const page = {
  spawn: { x: -8, y: 1 }, exit: { x: -5, y: 0 }, ink: { black: 1 }, bounds: { left: -10, right: 20, bottom: -2, top: 12 },
  solids: [{ color: 0, points: box(-10, -2, 40, 0) }],
};

before(loadPhysics);

function build(data) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel({ ...page, ...data }, { RAPIER, world, physics, scene: new THREE.Scene() });
  return { physics, level, step: (n) => Array.from({ length: n }, () => physics.step(DT)) };
}

test('with several baskets every apple has to be in one, and none may stay empty', () => {
  const baskets = basketsOf({ basket: { x: 0, y: 0, w: 2, h: 2 }, baskets: [{ x: 5, y: 0, w: 2, h: 2 }] });
  const [a, b] = [{ x: 0, y: 1 }, { x: 5, y: 1 }];
  assert.ok(isDelivered(baskets, [a, b]));
  assert.ok(!isDelivered(baskets, [a, a]), 'one is empty');
  assert.ok(!isDelivered(baskets, [a, b, { x: 9, y: 1 }]), 'one lies outside');
  assert.ok(isDelivered(baskets, [{ ...a, to: 0 }, { ...b, to: 1 }]));
  assert.ok(!isDelivered(baskets, [{ ...a, to: 1 }, { ...b, to: 0 }]), 'in the wrong ones');
  assert.ok(isDelivered([], []));
});

test('a present slides down a gentle slope that an ordinary box stays on', () => {
  const slope = { color: 0, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 2.4 }] };
  const { physics, level, step } = build({
    solids: [...page.solids, slope], blocks: [{ x: 5, y: 1.8, w: 0.8, h: 0.8, density: 28, color: 0, angle: -0.235 }], apples: [{ x: 1.6, y: 2.7, r: 0.5, gift: true }],
  });
  step(240);
  const [box_, gift] = level.movers.map(({ body }) => body.translation().x);
  assert.ok(box_ - 5 < 1.3, `box at ${box_}`);
  assert.ok(gift - 1.6 > 3, `present at ${gift}`);
  physics.dispose();
});

test('a sleigh slides on, and keeps in what lies on it', () => {
  const { physics, level, step } = build({ blocks: [{ x: 2, y: 0.8, w: 4, h: 1.6, sleigh: true }], crates: [{ x: 2, y: 1, size: 0.8, color: 0 }] });
  step(30);
  const [sleigh, crate] = level.movers;
  sleigh.body.setLinvel({ x: 5, y: 0 }, true);
  crate.body.setLinvel({ x: 5, y: 0 }, true);
  step(90);
  const [a, b] = [sleigh, crate].map(({ body }) => body.translation());
  assert.ok(a.x > 8, `sleigh at ${a.x}`);
  assert.ok(Math.abs(b.x - a.x) < 1.6 && b.y > 0.7, 'the crate rides along');
  physics.dispose();
});

test('a draft blows for as long as its fire burns, and is weaker the higher it is over the flue', () => {
  const drafts = new Drafts([{ x: 0, y: 0, w: 2, h: 5, speed: 20, fire: 0, over: 4 }]);
  drafts.update(DT);
  assert.equal(drafts.at(1, 2).y, 20);
  assert.ok(drafts.at(1, 7).y > 5 && drafts.at(1, 7).y < 15);
  assert.deepEqual(drafts.at(1, 9.5), { x: 0, y: 0 });
  drafts.isLit = () => false;
  for (let i = 0; i < 120; i++) drafts.update(DT);
  assert.equal(drafts.at(1, 2).y, 0);
  drafts.isLit = () => true;
  drafts.reset();
  drafts.update(DT);
  assert.equal(drafts.at(1, 2).y, 20, 'at once after a restart');
});

test('a present hovers over a chimney while the fire burns', () => {
  const data = { drafts: [{ x: 0, y: 0, w: 2.4, h: 4, speed: 34, fire: 0, over: 5 }], solids: page.solids, bounds: page.bounds, ink: page.ink };
  const walls = [box(-0.6, 0, 0, 4), box(2.4, 0, 3, 4)].map((points) => ({ color: 0, points }));
  const { physics, level, step } = build({ solids: [...page.solids, ...walls], apples: [{ x: 1.4, y: 6, r: 0.55, gift: true }] });
  const [{ body, outline }] = level.movers;
  const weather = new Weather(data);
  let isLit = true;
  weather.drafts.isLit = () => isLit;
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      const { x, y } = body.translation();
      weather.update(DT, [{ key: 1, solid: true, outlines: () => [{ points: outline, closed: true, width: 0.1 }], pose: { x, y, angle: body.rotation() }, body }]);
      step(1);
    }
    return body.translation();
  };
  const up = run(600);
  assert.ok(up.y > 4 && up.y < 9 && Math.abs(up.x - 1.2) < 1.2, `at ${up.x}, ${up.y}`);
  isLit = false;
  assert.ok(run(240).y < 1, 'it falls once the fire is out');
  physics.dispose();
});
