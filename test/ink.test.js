import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { axlePoint, movePin, pin, toWorld, wheelRadius } from '../src/ink/axle.js';
import { unfold } from '../src/ink/geometry.js';
import { BRUSHES, dip, INKS, METRES_PER_UNIT, penInk, SKETCHED_FOR, toolOf } from '../src/ink/inks.js';
import { partMass, split, weldsBetween } from '../src/ink/parts.js';
import { Pen } from '../src/ink/pen.js';
import { planWeights } from '../src/ink/plan.js';
import { Reserves } from '../src/ink/reserves.js';
import { createBody, makePart, shapeStroke, updateMass } from '../src/ink/stroke.js';

const DT = 1 / 60;
const ink = dip('black');
const SOLID = Object.keys(BRUSHES).filter((brush) => !BRUSHES[brush].limp);

/** Put a shape into the world as a drawing with one part. */
function createStroke(physics, shape, brushed = ink, ignored = []) {
  const part = makePart(physics, shape, brushed, ignored);
  return { ...createBody(physics, [part]), parts: [part], part, fill: part.fill };
}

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

test('a supply without end never runs out, and leaves the others alone', () => {
  const reserves = new Reserves({ black: Infinity, glue: 5 });
  const pen = dip('black');
  reserves.spend(pen, 1e6);
  reserves.spendOnFill(pen, 1e6);
  reserves.take(pen, 100);
  reserves.refund(pen, 10);
  reserves.take({ id: 'glue' }, 2);
  assert.deepEqual([reserves.left.black, reserves.left.glue, reserves.share], [Infinity, 3, 1]);
  assert.equal(reserves.metresLeft(pen), Infinity);
  assert.ok(reserves.covers([{ ink: pen, cost: 1e9 }]) && !reserves.covers([{ ink: { id: 'glue' }, cost: 4 }]));
});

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
  const line = createStroke(physics, shapeStroke([{ x: 0, y: 5 }, { x: 1, y: 5 }])).body;
  const drawing = createStroke(physics, shapeStroke(ellipse(5, 5, 0.5, 0.5)));
  const { body, fill } = drawing;
  physics.step(DT);
  assert.ok(line.mass() > 5 && line.mass() < 10, `1 m line weighs ${line.mass()} kg`);
  const hollow = body.mass();
  assert.ok(Math.abs(hollow / (Math.PI * line.mass()) - 1) < 0.03, `hollow loop weighs ${hollow}`);

  // Pour in half: heavier, and still in balance.
  const area = fill.areaLeft;
  fill.pour(area / 2, ink);
  updateMass(drawing);
  physics.step(DT);
  assert.ok(Math.abs(body.mass() - hollow - (area / 2) * ink.density) < 0.5);
  assert.ok(Math.abs(fill.share - 0.5) < 1e-6);
  assert.ok(Math.hypot(body.localCom().x, body.localCom().y) < 0.02, `balance point ${body.localCom().x}`);

  fill.pour(fill.areaLeft, ink);
  updateMass(drawing);
  physics.step(DT);
  assert.equal(fill.share, 1);
  const disc = Math.PI * 0.59 ** 2 * ink.density;
  assert.ok(Math.abs(body.mass() / disc - 1) < 0.05, `${body.mass()} vs ${disc}`);
  assert.ok(Math.abs(body.principalInertia() / body.mass() - 0.59 ** 2 / 2) < 0.02, 'disc inertia');
  assert.ok(Math.abs(body.localCom().x) < 0.02, 'still balanced');
});

test('a shape holds one kind of ink', async () => {
  const physics = await worldWithFloor();
  const { body, fill, ...rest } = createStroke(physics, shapeStroke(ellipse(5, 5, 1, 1)));
  const helium = dip('helium');
  const hollow = body.mass();
  assert.ok(fill.takes(ink) && fill.takes(helium));
  assert.equal(fill.lift, null);
  fill.pour(fill.areaLeft / 2, helium);
  assert.ok(fill.takes(helium) && !fill.takes(ink));
  updateMass({ body, fill, ...rest });
  assert.ok(body.mass() < hollow + 2, 'helium weighs next to nothing');
  assert.ok(Math.abs(fill.lift.kg - (fill.area / 2) * helium.lift) < 0.5, `${fill.lift.kg}`);
});

test('gas can be pressed into a shape past full, which strains its outline, sooner for a pen than for a marker', async () => {
  const physics = await worldWithFloor();
  for (const [brush, tough] of [['pen', 1], ['marker', 1.5]]) {
    const { fill } = createStroke(physics, shapeStroke(ellipse(5, 5, 1, 1)), dip('black', brush));
    const helium = dip('helium', brush);
    const { easy, most } = helium.overfill;
    assert.deepEqual([easy, most], [INKS.helium.overfill.easy * tough, INKS.helium.overfill.most * tough]);
    fill.pour(fill.area * easy, helium);
    assert.ok(Math.abs(fill.share - easy) < 1e-6 && fill.strain < 1e-6, 'it does not mind that much');
    assert.ok(Math.abs(fill.lift.kg - fill.area * easy * helium.lift) < 0.5, 'and lifts more');
    fill.pour((fill.area * (most - easy)) / 2, helium);
    assert.ok(Math.abs(fill.strain - 0.5) < 1e-6 && fill.takes(helium));
    fill.pour(99, helium);
    assert.ok(Math.abs(fill.share - most) < 1e-6 && fill.strain > 1 - 1e-6 && !fill.takes(helium));
  }
  const { fill } = createStroke(physics, shapeStroke(ellipse(5, 5, 1, 1)));
  fill.pour(99, ink);
  assert.deepEqual([fill.share, fill.strain], [1, 0], 'ink never goes past full');
});

test('a loop drawn around something is a cage', async () => {
  const physics = await worldWithFloor();
  const { RAPIER, world } = physics;
  const crate = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1.5));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.3).setDensity(30), crate);
  world.step();
  const { body, fill } = createStroke(physics, shapeStroke(ellipse(0, 1.5, 1, 1)));
  assert.ok(!fill.takes(ink) && fill.takes(dip('helium')), 'only gas goes around what is inside');
  run(physics, 3);
  const gap = Math.hypot(body.translation().x - crate.translation().x, body.translation().y - crate.translation().y);
  assert.ok(gap < 0.75, `crate is ${gap} m from the middle`);
  assert.ok(crate.translation().y > 0.3);
});

test('a loop is a cage if it is told that something solid is about to appear inside', async () => {
  const physics = await worldWithFloor();
  const loop = shapeStroke(ellipse(0, 3, 1, 1));
  assert.equal(makePart(physics, loop, ink).cage, false);
  assert.equal(makePart(physics, loop, ink, [], true).cage, true);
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
    const { body } = createStroke(physics, shapeStroke(path));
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
    createStroke(physics, shapeStroke(ellipse(0, 20, r + wobble, r - wobble)));
  }
});

test('a round wheel rolls much further than an oval one', async () => {
  const roll = async (rx, ry) => {
    const physics = await worldWithFloor();
    const { body } = createStroke(physics, shapeStroke(ellipse(0, ry + 0.09, rx, ry)));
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
  const { body } = createStroke(physics, shapeStroke(ellipse(0, (r + 0.09) / Math.cos(slope), r, r)));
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
  assert.ok(pen.findStart({ x: 0, y: -0.95 }, undefined, 1.2).y >= 0.09, 'unless it may look further');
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
  reserves.spend(dip('test', 'fineTip'), 3.4);
  assert.equal(reserves.left.test, 6);
  reserves.spend(dip('test', 'marker'), 1.7);
  assert.ok(Math.abs(reserves.left.test - 6 + 2 * BRUSHES.marker.cost) < 1e-9);
  delete INKS.test;
});

/**
 * Lay a line over a gap and drop a weight on its middle from this height.
 * Returns how far the line sags, or null if it snaps.
 */
function loadBridge(brush, span, weight, drop = 0, passes = 1) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  for (const side of [-1, 1]) {
    const bank = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(side * (span / 2 + 2), -1));
    world.createCollider(RAPIER.ColliderDesc.cuboid(2, 1).setFriction(0.9), bank);
  }
  const brushed = dip('black', brush);
  const y = brushed.width / 2 + 0.01;
  const shape = shapeStroke([{ x: -span / 2 - 0.4, y }, { x: span / 2 + 0.4, y }]);
  const { body, bend, parts: [part] } = drawJoined(physics, ...Array(passes).fill([shape.points, brush]));
  const middle = () => body.translation().y + bend.pointsOf(part)[part.points.length >> 1].y;
  const holds = (seconds) => {
    for (let i = 0; i < seconds / DT; i++) {
      physics.step(DT);
      if (bend.update(DT).snapped) return false;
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

test('every solid brush holds the player, and thicker lines bend less', () => {
  const [pen, marker] = SOLID.map((brush) => {
    assert.notEqual(loadBridge(brush, 4.5, 60, 1.5), null, `${brush} holds a jump`);
    return loadBridge(brush, 3, 60);
  });
  assert.ok(pen > 0.005 && pen < 0.07, `pen sags ${pen} m`);
  assert.ok(marker < pen / 3, `marker sags ${marker} m`);
});

test('thicker lines hold heavier loads before they snap', () => {
  assert.notEqual(loadBridge('pen', 4.5, 100), null);
  assert.equal(loadBridge('pen', 4.5, 400), null);
  assert.notEqual(loadBridge('marker', 4.5, 400), null);
});

test('one line holds the player over a short gap, and a long one takes two', () => {
  assert.notEqual(loadBridge('pen', 5.2, 60), null);
  assert.equal(loadBridge('pen', 7.4, 60), null, 'the second gap of level 1');
  const doubled = loadBridge('pen', 7.4, 60, 0, 2);
  assert.ok(doubled !== null && doubled < 0.3, `two lines sag ${doubled} m`);
  assert.notEqual(loadBridge('marker', 9, 60), null);
});

test('a long line survives being dropped across several supports', () => {
  for (const brush of SOLID) {
    const physics = createPhysics();
    const { RAPIER, world } = physics;
    for (const [left, right] of [[-6, 0], [5.2, 6.4], [13.8, 20]]) {
      const bank = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation((left + right) / 2, -1));
      world.createCollider(RAPIER.ColliderDesc.cuboid((right - left) / 2, 1).setFriction(0.9), bank);
    }
    const line = shapeStroke([{ x: -0.6, y: 0.5 }, { x: 14.4, y: 0.5 }]);
    const { bend } = createStroke(physics, line, dip('black', brush));
    for (let i = 0; i < 3 / DT; i++) {
      physics.step(DT);
      assert.equal(bend.update(DT).snapped, null, `${brush} snapped after ${(i * DT).toFixed(2)} s`);
    }
  }
});

/** Draw several lines, each joined to the ones before it. Returns the drawing. */
function drawJoined(physics, ...lines) {
  const parts = [];
  const welds = [];
  for (const [path, brush = 'pen'] of lines) {
    const part = makePart(physics, shapeStroke(path), dip('black', brush));
    for (const old of parts) welds.push(...weldsBetween(part, old));
    parts.push(part);
  }
  return { ...createBody(physics, parts, welds), parts, welds };
}

const flat = (from, to, y = 0) => [{ x: from, y }, { x: to, y }];

test('a line joins another where they touch, and only a brace stops them bending', async () => {
  const physics = await worldWithFloor();
  const single = drawJoined(physics, [flat(0, 4, 5)]);
  const branched = drawJoined(physics, [flat(0, 4, 5)], [[{ x: 2, y: 5 }, { x: 2, y: 7 }]]);
  assert.equal(branched.welds.length, 1);
  assert.ok(branched.bend.hinges.length > single.bend.hinges.length, 'the branch bends too');
  const arch = [{ x: 1, y: 5 }, { x: 2, y: 6 }, { x: 3, y: 5 }];
  const braced = drawJoined(physics, [flat(0, 4, 5)], [arch]);
  assert.equal(braced.welds.length, 2);
  const inside = braced.bend.hinges.filter(({ at }) => at.x + braced.body.translation().x > 1.2 && at.x + braced.body.translation().x < 2.8);
  assert.equal(inside.length, 0, 'an arch makes the middle rigid');
  assert.ok(braced.bend.hinges.length > 0, 'the ends still bend');
});

test('drawing along a line makes it stronger, but not unbreakable', async () => {
  const physics = await worldWithFloor();
  const { bend, parts } = drawJoined(physics, [flat(0, 4, 5)], [flat(0.5, 3.5, 5.05)]);
  const middle = bend.hinges.filter(({ at }) => Math.abs(at.x) < 1);
  assert.ok(middle.length > 10 && middle.every(({ part }) => part === parts[0]));
  assert.ok(middle.every(({ strength }) => strength === 2 * BRUSHES.pen.strength));
});

test('a drawing that snaps keeps its branches on the side they were drawn on', async () => {
  const physics = await worldWithFloor();
  const { bend, parts, welds } = drawJoined(
    physics,
    [flat(0, 4, 5)],
    [[{ x: 1, y: 5 }, { x: 1, y: 7 }]],
    [ellipse(3, 5.6, 0.5, 0.5)],
  );
  const hinge = bend.hinges.find(({ part, at }) => part === parts[0] && Math.abs(at.x) < 0.1);
  const [left, right] = split(parts, welds, bend.sidesOf(hinge)).sort((a, b) => a.parts[0].points[0].x - b.parts[0].points[0].x);
  assert.ok(left.parts.includes(parts[1]) && right.parts.includes(parts[2]));
  assert.equal(left.parts.length + right.parts.length, 4);
  assert.ok(left.welds.length === 1 && right.welds.length >= 1);
});

test('a joined drawing lands and comes to rest in one piece', async () => {
  const physics = await worldWithFloor();
  const { body, bend } = drawJoined(
    physics,
    [flat(0, 4, 2)],
    [[{ x: 0.5, y: 2 }, { x: 0.2, y: 1 }]],
    [[{ x: 3.5, y: 2 }, { x: 3.8, y: 1 }], 'marker'],
    [[{ x: 2, y: 2 }, { x: 2, y: 3.5 }]],
  );
  for (let i = 0; i < 5 / DT; i++) {
    physics.step(DT);
    assert.equal(bend.update(DT).snapped, null);
  }
  assert.ok(body.translation().y > 0.8 && body.translation().y < 1.3, `y is ${body.translation().y}`);
  assert.ok(Math.hypot(body.linvel().x, body.linvel().y) < 0.1, 'still moving');
});

test('a line through the middle of a wheel is an axle, and other lines join it', () => {
  const body = { translation: () => ({ x: 0, y: 0 }), rotation: () => 0 };
  const wheel = { body, wheel: { radius: 1, centre: { x: 0, y: 0 } } };
  const line = (...points) => axlePoint(shapeStroke(points).points, wheel);
  assert.deepEqual(line({ x: 0, y: 0.1 }, { x: 4, y: 0.1 }), { x: 0, y: 0 });
  assert.ok(line({ x: -3, y: 0.5 }, { x: 3, y: 0.5 }).y > 0.4, 'off-centre axle');
  assert.equal(line({ x: -1, y: 0 }, { x: 1, y: 0 }), null, 'spoke');
  assert.equal(line({ x: 0, y: 1 }, { x: 3, y: 1 }), null, 'touches the rim');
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
    const stroke = createStroke(physics, shapeStroke(ellipse(x, y, rx, ry)));
    return { ...stroke, wheel: { radius: wheelRadius(stroke.part.points), centre: { x: 0, y: 0 } } };
  });
  const [a, b] = wheels.map(({ body }) => body.translation());
  const path = [{ x: a.x, y: a.y + offCentre }, { x: b.x, y: b.y + offCentre }];
  const shape = shapeStroke(path);
  const at = wheels.map((w) => axlePoint(shape.points, w));
  const frame = createStroke(physics, shape, ink, wheels.map((w) => w.body));
  wheels.forEach((w, i) => pin(physics, frame, w, at[i]));
  const start = frame.body.translation().x;
  run(physics, 4);
  const gap = Math.hypot(
    wheels[0].body.translation().x - wheels[1].body.translation().x,
    wheels[0].body.translation().y - wheels[1].body.translation().y,
  );
  return { distance: frame.body.translation().x - start, gap, spin: wheels[0].body.angvel() };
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

/** Join two wheels on flat ground with a long line and let it sag. Returns how it went. */
async function sagCar(length, kg = 0) {
  const physics = await worldWithFloor();
  const { RAPIER, world } = physics;
  const wheels = [0, length].map((x) => {
    const stroke = createStroke(physics, shapeStroke(ellipse(x, 1.2, 1.1, 1.1)));
    return { ...stroke, wheel: { radius: wheelRadius(stroke.part.points), centre: { x: 0, y: 0 } } };
  });
  const [a, b] = wheels.map(({ body }) => body.translation());
  const frame = createStroke(physics, shapeStroke([a, b]), ink, wheels.map((w) => w.body));
  const axles = wheels.map((w, i) => pin(physics, frame, w, [a, b][i]));
  if (kg) {
    const load = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(length / 2, 1.8).lockRotations());
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.3).setMass(kg), load);
  }
  const out = { drift: 0, sag: 0, hop: 0, snapped: false, wheels };
  for (let i = 0; i < 480; i++) {
    physics.step(DT);
    const { changed, snapped } = frame.bend.update(DT);
    if (snapped) return { ...out, snapped: true };
    if (changed) axles.forEach(movePin);
    const points = frame.bend.pointsOf(frame.part).map((p) => toWorld(frame.body, p));
    const hubs = wheels.map(({ body }) => body.translation());
    [points[0], points.at(-1)].forEach((p, k) => (out.drift = Math.max(out.drift, Math.hypot(p.x - hubs[k].x, p.y - hubs[k].y))));
    out.sag = Math.max(out.sag, hubs[0].y - Math.min(...points.map(({ y }) => y)));
    if (i > 360) out.hop = Math.max(out.hop, hubs[0].y - 1.19, hubs[1].y - 1.19);
    out.gap = hubs[1].x - hubs[0].x;
  }
  return out;
}

test('the ends of a sagging line stay on the wheels, and pull them together', async () => {
  const loaded = await sagCar(9, 60);
  assert.ok(loaded.sag > 0.5, `sags ${loaded.sag} m`);
  assert.ok(loaded.drift < 0.03, `ends drift ${loaded.drift} m`);
  assert.ok(loaded.gap < 8.95, `wheels are ${loaded.gap} m apart`);
  assert.ok((await sagCar(9, 2000)).snapped, 'snaps under too much weight');
});

test('a car does not hop when its line sags down to the ground', async () => {
  const { sag, drift, hop } = await sagCar(16);
  assert.ok(sag > 0.9, `sags ${sag} m`);
  assert.ok(drift < 0.03, `ends drift ${drift} m`);
  assert.ok(hop < 0.04, `wheels hop ${hop} m`);
});

/** Straight back and forth between these places, as shaky as a hand. */
function backAndForth(...xs) {
  const path = [];
  xs.slice(1).forEach((to, k) => {
    const from = xs[k];
    const n = Math.round(Math.abs(to - from) / 0.05);
    for (let i = k ? 1 : 0; i <= n; i++) {
      const x = from + ((to - from) * i) / n;
      path.push({ x, y: 5 + 0.05 * Math.sin(x * 4 + k * 2) });
    }
  });
  return path;
}

test('going back over a line cuts it into lines on top of each other, and corners do not', () => {
  const ends = (path) => unfold(path, 0.18).map((piece) => Math.round(piece.at(-1).x * 5) / 5);
  assert.deepEqual(ends(backAndForth(0, 4)), [4]);
  assert.deepEqual(ends(backAndForth(0, 4, 0)), [4, 0]);
  assert.deepEqual(ends(backAndForth(0, 4, 1, 3)), [4, 1, 3]);
  const zigzag = [0, 1, 2, 3, 4].flatMap((k) => backAndForth(0, 1).map(({ x }) => ({ x: (k + x) * 0.5, y: k % 2 ? 1 - x : x })));
  assert.equal(unfold(zigzag, 0.18).length, 1);
  assert.equal(unfold(ellipse(0, 0, 1, 1), 0.18).length, 1);
});

test('every line of a stack adds its strength, in whatever way they overlap', async () => {
  const physics = await worldWithFloor();
  for (const ys of [[5, 5.05, 5.1], [5, 5.12, 5.24], [5, 5.12, 5], [5, 5.1, 4.9]]) {
    const { bend } = drawJoined(physics, ...ys.map((y) => [flat(0, 4, y)]));
    const middle = bend.hinges.filter(({ at }) => Math.abs(at.x) < 1);
    assert.ok(middle.length > 10, ys.join());
    assert.ok(middle.every(({ strength }) => Math.abs(strength / BRUSHES.pen.strength - 3) < 1e-6), `${ys}: ${middle.map(({ strength }) => strength)}`);
  }
  const { bend, parts } = drawJoined(physics, ...unfold(backAndForth(0, 4, 0, 4, 0), 0.18).map((path) => [path]));
  assert.ok(bend.hinges.filter(({ at }) => Math.abs(at.x) < 1).every(({ strength }) => strength > 3.9 * BRUSHES.pen.strength));
  assert.equal(new Set(bend.order).size, bend.blocks.length, 'everything moves along');
  for (const h of bend.hinges) h.moment = h.strength / 2;
  assert.ok(parts.every((part) => Math.abs(bend.strainOf(part) - 0.5) < 1e-6), 'all of them redden');
});

test('a marker beats the same ink in pen lines', () => {
  const { pen, marker } = BRUSHES;
  assert.ok(marker.strength / marker.cost > 1.7 * (pen.strength / pen.cost));
  assert.ok(marker.stiffness / marker.cost > 3 * (pen.stiffness / pen.cost));
});

test('a unit of black ink weighs the same in every line and in a filled shape', () => {
  const { density, fillCost } = INKS.black;
  const line = 0.18 * METRES_PER_UNIT * density;
  for (const { width, cost } of Object.values(BRUSHES)) assert.ok(Math.abs((width * METRES_PER_UNIT * density) / cost - line) < 1e-9);
  assert.ok(Math.abs((METRES_PER_UNIT ** 2 * density) / fillCost - line) < 1e-9);
});

test('a sketch tells what it would weigh in ink, together with what it touches', () => {
  const physics = createPhysics();
  const sketch = (raw, brush = 'pen') => ({ raw, ink: dip('black', brush) });
  const weigh = (sketches, joinsOf = () => []) => planWeights(physics, sketches, joinsOf);
  const line = (x, y, to) => [{ x, y }, to];
  const flat = sketch(line(0, 0, { x: 4, y: 0 }));
  assert.equal(weigh([flat]).get(flat).filled, null);
  const alone = weigh([flat]).get(flat).kg;
  assert.ok(Math.abs(alone - 4 * 0.18 * INKS.black.density) <= 2, `${alone} kg`);
  const marker = sketch(flat.raw, 'marker');
  assert.ok(weigh([marker]).get(marker).kg > alone * 1.6);

  // The same shape in ink weighs as much as was promised, both hollow and full.
  const hull = sketch(ellipse(10, 0, 2, 1));
  const plan = weigh([hull]).get(hull);
  const { part, fill } = createStroke(physics, shapeStroke(hull.raw));
  assert.equal(plan.kg, Math.round(partMass(part).area));
  fill.pour(100, ink);
  assert.equal(plan.filled, Math.round(partMass(part).area));

  // A mast on a hull is one drawing with it, and only the newest sketch tells the weight.
  const other = createPhysics();
  const mast = sketch(line(10, 1, { x: 10, y: 5 }));
  const both = planWeights(other, [hull, flat, mast], () => []);
  assert.ok(!both.has(hull));
  assert.equal(both.get(flat).kg, alone);
  assert.ok(Math.abs(both.get(mast).kg - plan.kg - alone) <= 2);

  // An axle doesn't become part of its wheel.
  const wheel = sketch(ellipse(20, 0, 1, 1));
  const axle = sketch(line(18, 0, { x: 24, y: 0 }));
  assert.equal(planWeights(other, [wheel, axle], () => []).size, 2);

  const { part: crate, body } = createStroke(other, shapeStroke(ellipse(30, 0, 1, 1)));
  const handle = sketch(line(31, 0, { x: 34, y: 0 }));
  const joined = planWeights(other, [handle], () => [{ parts: [crate], body }]).get(handle);
  assert.ok(joined.kg > partMass(crate).area + 15);
  assert.equal(joined.filled, null);
});

test('each sketch is paid from the reserve of its own pen', () => {
  const reserves = new Reserves({ black: 5, magnet: 2 });
  const item = (tool, cost) => ({ ink: penInk(tool), cost });
  assert.ok(reserves.covers([item('pen', 2), item('marker', 3), item('magnet', 2)]));
  assert.ok(!reserves.covers([item('pen', 2), item('fineTip', 3.1)]));
  assert.ok(!reserves.covers([item('pen', 1), item('magnet', 2.1)]));
});

test('every pen has its own look in a sketch', () => {
  for (const id of Object.keys(SKETCHED_FOR)) assert.equal(toolOf(penInk(id)), id);
  const pens = [...Object.keys(BRUSHES), ...Object.keys(INKS).filter((id) => INKS[id].brush)];
  assert.deepEqual(Object.keys(SKETCHED_FOR).sort(), pens.sort());
});
