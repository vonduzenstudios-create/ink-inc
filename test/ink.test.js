import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { axlePoint, pin, wheelRadius } from '../src/ink/axle.js';
import { BRUSHES, dip, INKS } from '../src/ink/inks.js';
import { Pen } from '../src/ink/pen.js';
import { Reserves } from '../src/ink/reserves.js';
import { applyFill, createStrokeBody, shapeStroke } from '../src/ink/stroke.js';

const DT = 1 / 60;
const ink = dip('black');

before(loadPhysics);

const ellipse = (cx, cy, rx, ry, turn = 1, n = 90) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2 * turn;
    return { x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry };
  });

/** A flat floor at y = 0, or tilted down to the right through the origin. */
async function worldWithFloor(slope = 0) {
  const physics = createPhysics();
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

test('weight comes from the amount of ink, in a line or poured into a loop', async () => {
  const physics = await worldWithFloor();
  const line = createStrokeBody(physics, shapeStroke([{ x: 0, y: 5 }, { x: 1, y: 5 }]), ink).body;
  const { body, fill } = createStrokeBody(physics, shapeStroke(ellipse(5, 5, 0.5, 0.5)), ink);
  physics.step(DT);
  assert.ok(line.mass() > 5 && line.mass() < 10, `1 m line weighs ${line.mass()} kg`);
  const hollow = body.mass();
  assert.ok(Math.abs(hollow / (Math.PI * line.mass()) - 1) < 0.03, `hollow loop weighs ${hollow}`);

  // Pour in half, off to the right: heavier, and out of balance.
  const area = fill.areaLeft;
  fill.pourAt({ x: 0.4, y: 0 });
  fill.pour(area / 2);
  applyFill(body, fill, ink);
  physics.step(DT);
  assert.ok(Math.abs(body.mass() - hollow - (area / 2) * ink.density) < 0.5);
  assert.ok(body.localCom().x > 0.05, `balance point ${body.localCom().x}`);

  fill.pour(fill.areaLeft);
  applyFill(body, fill, ink);
  physics.step(DT);
  assert.equal(fill.share, 1);
  const disc = Math.PI * 0.59 ** 2 * ink.density;
  assert.ok(Math.abs(body.mass() / disc - 1) < 0.05, `${body.mass()} vs ${disc}`);
  assert.ok(Math.abs(body.principalInertia() / body.mass() - 0.59 ** 2 / 2) < 0.02, 'disc inertia');
  assert.ok(Math.abs(body.localCom().x) < 0.02, 'balanced again');
});

test('a loop drawn around something is a cage', async () => {
  const physics = await worldWithFloor();
  const { RAPIER, world } = physics;
  const crate = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1.5));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.3).setDensity(30), crate);
  world.step();
  const { body, fill } = createStrokeBody(physics, shapeStroke(ellipse(0, 1.5, 1, 1)), ink);
  assert.equal(fill, null);
  run(physics, 3);
  const gap = Math.hypot(body.translation().x - crate.translation().x, body.translation().y - crate.translation().y);
  assert.ok(gap < 0.75, `crate is ${gap} m from the middle`);
  assert.ok(crate.translation().y > 0.3);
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
  assert.ok(oval < round * 0.8, `oval wheel rolled ${oval} m`);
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
  const pen = new Pen(physics, ink.width);
  assert.deepEqual(pen.findStart({ x: 0, y: 1 }), { x: 0, y: 1 });
  assert.ok(pen.findStart({ x: 0, y: -0.1 }).y >= 0.09);
  assert.equal(pen.findStart({ x: 0, y: -0.95 }), null);
  const path = pen.move({ x: 0, y: 1 }, { x: 3, y: -1 });
  assert.ok(path.every((p) => p.y > 0.09));
  assert.ok(Math.abs(path.at(-1).x - 3) < 0.05, `stopped at ${path.at(-1).x}`);
});

test('each ink drains only its own reserve, by the cost of the brush', () => {
  INKS.test = { ...INKS.black, cost: 2 };
  const reserves = new Reserves({ black: 10, test: 10 });
  reserves.spend(dip('test'), 1.7);
  assert.equal(reserves.left.black, 10);
  assert.equal(reserves.left.test, 8);
  assert.equal(reserves.share, 0.9);
  reserves.spend(dip('test', 'fine'), 1.7);
  assert.equal(reserves.left.test, 7);
  reserves.spend(dip('test', 'bold'), 1.7);
  assert.equal(reserves.left.test, 3);
  delete INKS.test;
});

/**
 * Lay a line over a gap and drop a weight on its middle from this height.
 * Returns how far the line sags, or null if it snaps.
 */
function loadBridge(brush, span, weight, drop = 0) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  for (const side of [-1, 1]) {
    const bank = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(side * (span / 2 + 2), -1));
    world.createCollider(RAPIER.ColliderDesc.cuboid(2, 1).setFriction(0.9), bank);
  }
  const brushed = dip('black', brush);
  const y = brushed.width / 2 + 0.01;
  const shape = shapeStroke([{ x: -span / 2 - 0.4, y }, { x: span / 2 + 0.4, y }]);
  const { body, bend } = createStrokeBody(physics, shape, brushed);
  const middle = () => body.translation().y + bend.points[bend.points.length >> 1].y;
  const holds = (seconds) => {
    for (let i = 0; i < seconds / DT; i++) {
      physics.step(DT);
      if (bend.update(DT).snapAt >= 0) return false;
    }
    return true;
  };
  assert.ok(holds(2), 'holds its own weight');
  const before = middle();
  const top = before + brushed.width / 2;
  const load = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, top + 0.9 + drop).lockRotations());
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.85).setDensity(0).setMass(weight), load);
  if (!holds(4)) return null;
  assert.ok(load.translation().y > 0, 'the load is still on the bridge');
  return before - middle();
}

test('every brush holds the player, and thicker lines bend less', () => {
  const [fine, medium, bold] = Object.keys(BRUSHES).map((brush) => {
    assert.notEqual(loadBridge(brush, 4.5, 60, 1.5), null, `${brush} holds a jump`);
    return loadBridge(brush, 3, 60);
  });
  assert.ok(fine > 0.05 && fine < 0.2, `fine sags ${fine} m`);
  assert.ok(medium < fine / 3, `medium sags ${medium} m`);
  assert.ok(bold < medium / 3, `bold sags ${bold} m`);
});

test('thicker lines hold heavier loads before they snap', () => {
  assert.equal(loadBridge('fine', 4.5, 300), null);
  assert.notEqual(loadBridge('medium', 4.5, 300), null);
  assert.equal(loadBridge('medium', 4.5, 1000), null);
  assert.notEqual(loadBridge('bold', 4.5, 1000), null);
});

test('a long line survives being dropped across several supports', () => {
  for (const brush of Object.keys(BRUSHES)) {
    const physics = createPhysics();
    const { RAPIER, world } = physics;
    for (const [left, right] of [[-6, 0], [5.2, 6.4], [13.8, 20]]) {
      const bank = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation((left + right) / 2, -1));
      world.createCollider(RAPIER.ColliderDesc.cuboid((right - left) / 2, 1).setFriction(0.9), bank);
    }
    const line = shapeStroke([{ x: -0.6, y: 0.5 }, { x: 14.4, y: 0.5 }]);
    const { bend } = createStrokeBody(physics, line, dip('black', brush));
    for (let i = 0; i < 3 / DT; i++) {
      physics.step(DT);
      assert.equal(bend.update(DT).snapAt, -1, `${brush} snapped after ${(i * DT).toFixed(2)} s`);
    }
  }
});

test('round shapes take axles and others do not', () => {
  const radius = (path) => wheelRadius(shapeStroke(path).points);
  assert.ok(Math.abs(radius(ellipse(0, 0, 0.7, 0.7)) - 0.7) < 0.02);
  assert.ok(radius(ellipse(0, 0, 0.9, 0.5)) > 0);
  const square = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }, { x: 0, y: 0 }];
  assert.equal(radius(square), 0);
});

/** Let a car with two wheels of this shape roll down a slope. Returns how far it gets. */
async function rollCar(rx, ry, offCentre = 0) {
  const slope = Math.PI / 18;
  const physics = await worldWithFloor(slope);
  const wheels = [0, 2.5].map((d) => {
    const lift = Math.max(rx, ry) + 0.12;
    const x = d * Math.cos(slope) + lift * Math.sin(slope);
    const y = -d * Math.sin(slope) + lift * Math.cos(slope);
    const stroke = createStrokeBody(physics, shapeStroke(ellipse(x, y, rx, ry)), ink);
    return { ...stroke, wheel: wheelRadius(stroke.points) };
  });
  const [a, b] = wheels.map(({ body }) => body.translation());
  const path = [{ x: a.x, y: a.y + offCentre }, { x: b.x, y: b.y + offCentre }];
  const shape = shapeStroke(path);
  const at = wheels.map((w) => axlePoint(shape.points, w));
  const frame = createStrokeBody(physics, shape, ink, wheels.map((w) => w.body)).body;
  wheels.forEach((w, i) => pin(physics, frame, w.body, at[i]));
  const start = frame.translation().x;
  run(physics, 4);
  const gap = Math.hypot(
    wheels[0].body.translation().x - wheels[1].body.translation().x,
    wheels[0].body.translation().y - wheels[1].body.translation().y,
  );
  return { distance: frame.translation().x - start, gap, spin: wheels[0].body.angvel() };
}

test('a car rolls downhill, and round wheels beat oval ones', async () => {
  const round = await rollCar(0.6, 0.6);
  const oval = await rollCar(0.85, 0.42);
  const lopsided = await rollCar(0.6, 0.6, 0.3);
  assert.ok(Math.abs(round.gap - 2.5) < 0.05, `axles hold: ${round.gap}`);
  assert.ok(round.distance > 9, `round: ${round.distance} m`);
  assert.ok(oval.distance < round.distance * 0.3, `oval: ${oval.distance} m`);
  assert.ok(lopsided.distance > 5 && lopsided.gap < 2.6, `off-centre axles hold: ${lopsided.gap}`);
});
