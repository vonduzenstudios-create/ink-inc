import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPhysics } from '../src/core/physics.js';
import { INKS } from '../src/ink/inks.js';
import { Pen } from '../src/ink/pen.js';
import { Reserves } from '../src/ink/reserves.js';
import { createStrokeBody, shapeStroke } from '../src/ink/stroke.js';

const DT = 1 / 60;
const ink = INKS.black;

const ellipse = (cx, cy, rx, ry, turn = 1, n = 90) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2 * turn;
    return { x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry };
  });

/** A flat floor at y = 0, or tilted down to the right through the origin. */
async function worldWithFloor(slope = 0) {
  const physics = await createPhysics();
  const { RAPIER, world } = physics;
  const floor = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed()
      .setRotation(-slope)
      .setTranslation(-Math.sin(slope), -Math.cos(slope)),
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1).setFriction(0.9), floor);
  world.step();
  return physics;
}

const run = (physics, seconds) => {
  for (let i = 0; i < seconds / DT; i++) physics.step(DT);
};

test('a line stays open and a loop closes', () => {
  assert.equal(shapeStroke([{ x: 0, y: 0 }, { x: 4, y: 0.5 }]).closed, false);
  assert.equal(shapeStroke(ellipse(0, 0, 1, 1)).closed, true);
  assert.equal(shapeStroke(ellipse(0, 0, 1, 1, 0.97)).closed, true, 'small gap');
  assert.equal(shapeStroke(ellipse(0, 0, 1, 1, 1.08)).closed, true, 'ends overlap');
  assert.equal(shapeStroke(ellipse(0, 0, 1, 1, 0.75)).closed, false, 'wide gap');
  const cup = [{ x: 0, y: 2 }, { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 2 }];
  assert.equal(shapeStroke(cup).closed, false, 'cup');
  const thereAndBack = [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 0.05 }];
  assert.equal(shapeStroke(thereAndBack).closed, false, 'doubled line');
});

test('a circle whose ends are drawn over each other closes', () => {
  for (let i = 0; i < 100; i++) {
    const past = 1 + (i % 10) * 0.015;
    const drift = Math.sin(i * 7) * 0.05;
    const path = Array.from({ length: 80 }, (_, k) => {
      const t = (k / 79) * past * Math.PI * 2;
      const r = 1 + (drift * k) / 79 + 0.012 * Math.sin(k * 2.3 + i);
      return { x: Math.cos(t) * r, y: Math.sin(t) * r };
    });
    assert.equal(shapeStroke(path).closed, true, `circle ${i}`);
  }
});

test('ends that cross are trimmed back to a clean loop', () => {
  const path = [{ x: 0.1, y: -0.2 }, { x: 0.1, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 0 }, { x: -0.1, y: 0 }];
  const { closed, points } = shapeStroke(path);
  assert.equal(closed, true);
  assert.ok(Math.min(...points.map((p) => p.y)) > -0.05);
});

test('weight comes from the amount of ink, or the area once filled', async () => {
  const physics = await worldWithFloor();
  const line = createStrokeBody(physics, shapeStroke([{ x: 0, y: 5 }, { x: 1, y: 5 }]), ink).body;
  const disc = createStrokeBody(physics, shapeStroke(ellipse(5, 5, 0.5, 0.5)), ink).body;
  physics.step(DT);
  assert.ok(line.mass() > 5 && line.mass() < 10, `1 m line weighs ${line.mass()} kg`);
  // The fill, plus the half of the line that sticks out past it.
  const expected = (Math.PI * 0.25 + Math.PI * 0.09) * ink.density;
  assert.ok(Math.abs(disc.mass() - expected) / expected < 0.05, `${disc.mass()} vs ${expected}`);
  assert.ok(Math.abs(disc.principalInertia() / disc.mass() - 0.59 ** 2 / 2) < 0.02, 'disc inertia');
});

for (const [name, path] of Object.entries({
  line: [{ x: -1, y: 1 }, { x: 1, y: 1.3 }],
  circle: ellipse(0, 1.5, 0.8, 0.8),
  star: Array.from({ length: 11 }, (_, i) => {
    const r = i % 2 ? 0.5 : 1.2;
    const t = (i / 10) * Math.PI * 2;
    return { x: Math.cos(t) * r, y: 2 + Math.sin(t) * r };
  }),
})) {
  test(`a ${name} lands on the floor and comes to rest`, async () => {
    const physics = await worldWithFloor();
    const { body } = createStrokeBody(physics, shapeStroke(path), ink);
    run(physics, 6);
    const y = body.translation().y;
    assert.ok(y > 0.08 && y < 1.4, `y is ${y}`);
    assert.ok(Math.hypot(body.linvel().x, body.linvel().y) < 0.1, 'still moving');
  });
}

test('every size of circle gets a body', async () => {
  const physics = await worldWithFloor();
  for (let i = 0; i < 200; i++) {
    const r = 0.15 + i * 0.02;
    const wobble = (i % 5) * 0.03 * r;
    createStrokeBody(physics, shapeStroke(ellipse(0, 20, r + wobble, r - wobble)), ink);
  }
});

test('a round wheel rolls much further than an oval one', async () => {
  const roll = async (rx, ry) => {
    const physics = await worldWithFloor();
    const { body } = createStrokeBody(physics, shapeStroke(ellipse(0, ry + 0.09, rx, ry)), ink);
    body.setLinvel({ x: 5, y: 0 }, true);
    body.setAngvel(-5 / (Math.sqrt(rx * ry) + 0.09), true);
    run(physics, 5);
    return body.translation().x;
  };
  const round = await roll(0.7, 0.7);
  const oval = await roll(1, 0.5);
  assert.ok(round > 18, `round wheel rolled ${round} m`);
  assert.ok(oval < round * 0.7, `oval wheel rolled ${oval} m`);
});

test('a wheel speeds up on a slope like a real disc', async () => {
  const slope = Math.PI / 12;
  const physics = await worldWithFloor(slope);
  const r = 0.7;
  const { body } = createStrokeBody(physics, shapeStroke(ellipse(0, (r + 0.09) / Math.cos(slope), r, r)), ink);
  physics.step(DT);
  const inertiaRatio = body.principalInertia() / (body.mass() * (r + 0.09) ** 2);
  run(physics, 2);
  const speed = Math.hypot(body.linvel().x, body.linvel().y);
  const ideal = (20 * Math.sin(slope) * 2) / (1 + inertiaRatio);
  assert.ok(Math.abs(speed / ideal - 1) < 0.12, `${speed} m/s, ideal ${ideal}`);
});

test('the pen slides along the floor and never enters it', async () => {
  const physics = await worldWithFloor();
  const pen = new Pen(physics);
  assert.deepEqual(pen.findStart({ x: 0, y: 1 }), { x: 0, y: 1 });
  assert.ok(pen.findStart({ x: 0, y: -0.1 }).y >= 0.09);
  assert.equal(pen.findStart({ x: 0, y: -0.95 }), null);
  const path = pen.move({ x: 0, y: 1 }, { x: 3, y: -1 });
  assert.ok(path.every((p) => p.y > 0.09));
  assert.ok(Math.abs(path.at(-1).x - 3) < 0.05, `stopped at ${path.at(-1).x}`);
});

test('each ink drains only its own reserve', () => {
  INKS.test = { ...ink, cost: 2 };
  const reserves = new Reserves({ black: 10, test: 10 });
  reserves.spend('test', 1.7);
  assert.equal(reserves.left.black, 10);
  assert.equal(reserves.left.test, 8);
  assert.equal(reserves.share, 0.9);
  delete INKS.test;
});
