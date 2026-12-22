import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { pushes, wrap } from '../src/ink/band.js';
import { Cords } from '../src/ink/cords.js';
import { dist, pathLength } from '../src/ink/geometry.js';
import { BRUSHES, dip } from '../src/ink/inks.js';
import { cornersOf, tighten } from '../src/ink/route.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { Motor } from '../src/player/motor.js';
import { BODY } from '../src/player/tuning.js';

const DT = 1 / 60;
const ROPE = dip('black', 'rope');
const ELASTIC = dip('elastic');
const art = { setShape() {}, dispose() {}, dry: () => false };
const blot = { group: new THREE.Group(), dry() {}, dispose() {} };

before(loadPhysics);

/** A floor at y = 0, the player and an empty page. */
function setup({ spawn = { x: -20, y: 0.82 }, solids = [] } = {}) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  world.createCollider(RAPIER.ColliderDesc.cuboid(100, 1).setTranslation(0, -1), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
  for (const { points: [a, , c] } of solids) {
    const box = RAPIER.ColliderDesc.cuboid((c.x - a.x) / 2, (c.y - a.y) / 2).setTranslation((a.x + c.x) / 2, (a.y + c.y) / 2);
    world.createCollider(box, world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
  }
  const strokes = [];
  const motor = new Motor({ RAPIER, world, spawn, findRope: (at, reach) => cords.within(at, reach) });
  const cords = new Cords({ physics, scene: new THREE.Scene(), getStrokes: () => strokes, getMotor: () => motor, solids });
  physics.step(DT);
  const sim = {
    physics, strokes, motor, cords, top: -Infinity, low: Infinity,
    get at() { return motor.body.translation(); },
    run(seconds, keys = {}, each = () => {}) {
      sim.top = -Infinity;
      sim.low = Infinity;
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        motor.update(DT, { x: 0, up: false, down: false, jumpHeld: false, ...keys, jumpPressed: i === 0 && Boolean(keys.jumpHeld), upPressed: i === 0 && Boolean(keys.up) });
        cords.update(DT, -50);
        physics.step(DT);
        sim.top = Math.max(sim.top, sim.at.y);
        sim.low = Math.min(sim.low, sim.at.y);
        each(i * DT);
      }
    },
    /** Draw between points, tied to blots at the ends that are asked for. */
    tie(ink, points, ends = [true, true]) {
      for (const [k, p] of [[0, points[0]], [1, points.at(-1)]]) if (ends[k]) cords.addBlot(p, blot);
      const ties = [cords.tieAt(points[0], ink), cords.tieAt(points.at(-1), { width: ink.width, from: points[0], elastic: ink === ELASTIC })];
      return cords.add({ points, ink, art, ties });
    },
    draw(points, brush = 'medium') {
      const ink = dip('black', brush);
      const part = makePart(physics, shapeStroke(points), ink);
      const stroke = { ...createBody(physics, [part]), parts: [part] };
      strokes.push(stroke);
      return stroke;
    },
  };
  return sim;
}

const stretch = ({ points, length }) => pathLength(points) / length;

test('a rope that is dragged off a blot hangs straight down from it', () => {
  const sim = setup();
  const cord = sim.tie(ROPE, [{ x: 0, y: 6 }, { x: 3, y: 6 }], [true, false]);
  assert.equal(cord.span, false);
  sim.run(12);
  const end = cord.points.at(-1);
  assert.ok(Math.abs(end.x) < 0.25 && Math.abs(end.y - 3) < 0.1, `ends at ${end.x}, ${end.y}`);
  assert.ok(stretch(cord) < 1.01);
});

test('a rope between two blots carries the player without stretching or collapsing', () => {
  const sim = setup({ spawn: { x: 1, y: 5.5 } });
  const cord = sim.tie(ROPE, [{ x: -2, y: 6 }, { x: 4, y: 6 }]);
  assert.equal(cord.span, true);
  let most = 0;
  sim.run(3, {}, () => (most = Math.max(most, stretch(cord))));
  assert.equal(sim.motor.state, 'cross');
  assert.ok(most < 1.05, `stretched to ${most}`);
  assert.ok(sim.at.y > 4 && sim.at.y < 5.1, `hangs at ${sim.at.y}`);
  // Nobody can stand on it, but they can cross it hand over hand.
  const from = sim.at.x;
  sim.run(0.5, { x: 1 });
  assert.ok(sim.at.x > from + 1, `crossed ${sim.at.x - from} m`);
});

test('the player climbs a hanging rope, swings on it and leaps off', () => {
  const sim = setup({ spawn: { x: 0, y: 3 } });
  const cord = sim.tie(ROPE, [{ x: 0, y: 9 }, { x: 0, y: 2.5 }], [true, false]);
  sim.run(1);
  assert.equal(sim.motor.state, 'rope');
  const from = sim.at.y;
  sim.run(0.5, { up: true });
  assert.ok(sim.at.y > from + 1.2, `climbed ${sim.at.y - from}`);
  let widest = 0;
  for (let i = 0; i < 8; i++) {
    const side = Math.sign(cord.velocityAt(sim.motor.grip.s).x) || 1;
    sim.run(0.7, { x: side }, () => (widest = Math.max(widest, Math.abs(sim.at.x))));
  }
  assert.ok(widest > 1.2, `swung ${widest}`);
  assert.ok(stretch(cord) < 1.03);
  sim.run(0.3, { jumpHeld: true });
  assert.equal(sim.motor.state, 'air');
});

test('elastic throws the player back, higher with jump held, but never without end', () => {
  const land = (keys) => {
    const sim = setup({ spawn: { x: 0, y: 7 } });
    sim.tie(ELASTIC, [{ x: -2.5, y: 3 }, { x: 2.5, y: 3 }]);
    sim.run(0.75, keys);
    const { low } = sim;
    const tops = [];
    let rising = false;
    sim.run(8, keys, () => {
      const { y } = sim.motor.body.linvel();
      if (rising && y <= 0) tops.push(sim.at.y);
      rising = y > 0;
    });
    return { low, tops, end: sim.at.y };
  };
  const idle = land({});
  assert.ok(idle.low < 3.3 && idle.low > 1.2, `sank to ${idle.low}`);
  assert.ok(idle.tops[0] < 7 && idle.tops[1] < idle.tops[0], `bounced to ${idle.tops}`);
  const high = land({ jumpHeld: true });
  assert.ok(high.tops[0] > 7.5, `bounced to ${high.tops}`);
  assert.ok(Math.max(...high.tops) < 12, `bounced to ${high.tops}`);
});

test('the player can jump up through elastic', () => {
  const sim = setup({ spawn: { x: 0, y: 0.82 } });
  sim.tie(ELASTIC, [{ x: -2, y: 2 }, { x: 2, y: 2 }]);
  sim.run(0.3);
  sim.run(0.35, { jumpHeld: true });
  assert.ok(sim.top > 3, `reached ${sim.top}`);
});

test('a ball bounces on elastic, and a car is pulled by it', () => {
  const sim = setup();
  sim.tie(ELASTIC, [{ x: -2, y: 2 }, { x: 2, y: 2 }]);
  const circle = Array.from({ length: 61 }, (_, i) => ({ x: 0.5 * Math.cos(i * 0.10472), y: 6 + 0.5 * Math.sin(i * 0.10472) }));
  const { body } = sim.draw(circle);
  let low = Infinity;
  let top = 0;
  sim.run(2, {}, (t) => {
    low = Math.min(low, body.translation().y);
    if (t > 0.9) top = Math.max(top, body.translation().y);
  });
  assert.ok(low < 2.5 && low > 0.6, `sank to ${low}`);
  assert.ok(top > 3.5 && top < 6, `bounced to ${top}`);
});

test('a light drawing hangs from a rope with the player on it', () => {
  const sim = setup({ spawn: { x: 1, y: 3.5 } });
  // A bridge over nothing, held up by a rope at each end.
  const bridge = sim.draw([{ x: -2, y: 5 }, { x: 4, y: 5 }]);
  sim.tie(ROPE, [{ x: -2, y: 9 }, { x: -2, y: 5 }], [true, false]);
  sim.tie(ROPE, [{ x: 4, y: 9 }, { x: 4, y: 5 }], [true, false]);
  const hanging = sim.tie(ROPE, [{ x: 1, y: 5 }, { x: 1, y: 2 }], [false, false]);
  assert.ok(hanging.ties[0].stroke === bridge && !hanging.ties[1]);
  sim.run(4);
  assert.equal(sim.motor.state, 'rope');
  assert.ok(Math.abs(bridge.body.translation().y - 5) < 0.6, `bridge at ${bridge.body.translation().y}`);
  assert.ok(Math.abs(bridge.body.angvel()) < 0.5);
});

test('a rope lies on the floor and does not sink into it', () => {
  const sim = setup();
  const cord = sim.tie(ROPE, [{ x: 0, y: 2 }, { x: 5, y: 2 }], [true, false]);
  sim.run(6);
  assert.ok(Math.min(...cord.points.map(({ y }) => y)) > 0.02);
  assert.ok(stretch(cord) < 1.05);
});

test('solid lines are never tied to a blot, and limp ones are never solid', () => {
  assert.deepEqual(Object.keys(BRUSHES).filter((id) => dip('black', id).limp), ['rope']);
  assert.ok(ELASTIC.limp);
  const sim = setup({ spawn: { x: 0, y: 5 } });
  sim.cords.addBlot({ x: 0, y: 3 }, blot);
  sim.run(1);
  assert.ok(sim.at.y < BODY.halfHeight + 0.05, 'fell past the blot');
});

test('a band takes the shortest way around what presses into it', () => {
  const [a, b] = [{ x: 0, y: 0 }, { x: 4, y: 0 }];
  const path = wrap(a, b, 1, [{ x: 1, y: -0.2 }, { x: 2, y: -1 }, { x: 3, y: 1 }]);
  assert.deepEqual(path, [a, { x: 2, y: -1 }, b]);
  const [, push] = pushes(path);
  assert.ok(Math.abs(push.x) < 1e-9 && Math.abs(push.y - 2 / Math.sqrt(5)) < 1e-9);
  assert.ok(dist(a, b) < pathLength(path));
});

const LEDGE = { points: [{ x: -10, y: -5 }, { x: 0, y: -5 }, { x: 0, y: 4 }, { x: -10, y: 4 }] };
const inGround = ({ x, y }) => x > -10 && x < -0.01 && y > -5 && y < 3.99;
/** Whether any part of a path runs through the ledge. */
const cuts = (points) => points.slice(1).some((b, i) =>
  Array.from({ length: 41 }, (_, k) => ({ x: points[i].x + ((b.x - points[i].x) * k) / 40, y: points[i].y + ((b.y - points[i].y) * k) / 40 })).some(inGround));

test('elastic drawn around a ledge rests on its corner', () => {
  const corners = cornersOf([LEDGE], 0.06);
  assert.equal(corners.length, 4);
  const drawn = [{ x: -2, y: 4 }, { x: -1, y: 5 }, { x: 0.5, y: 5 }, { x: 1, y: 3 }, { x: 0, y: 1 }];
  const tight = tighten(drawn, corners);
  assert.equal(tight.length, 3);
  assert.ok(!cuts(tight) && dist(tight[1], { x: 0, y: 4 }) < 0.07);
  // With the end carried clear of the ledge it comes off the corner, and it goes back on.
  const off = tighten([...tight, { x: 6, y: 8 }], corners);
  assert.equal(off.length, 2);
  assert.equal(tighten([...off, { x: 3, y: 8 }, { x: 3, y: 0 }], corners).length, 3);
});

test('elastic never cuts through a ledge while the player bounces beside it', () => {
  const sim = setup({ spawn: { x: 1, y: 8 }, solids: [LEDGE] });
  const cord = sim.tie(ELASTIC, [{ x: -1.5, y: 4.3 }, { x: 4, y: 4.3 }]);
  let bends = 0;
  let top = 0;
  sim.run(5, { jumpHeld: true }, (t) => {
    assert.ok(!cuts(cord.path) && !cuts(cord.outline(9)) && !cuts(cord.points), `cuts the ledge after ${t} s`);
    if (cord.path.some(({ into }) => into)) bends++;
    if (t > 1) top = Math.max(top, sim.at.y);
  });
  assert.ok(bends > 5, 'bent over the corner');
  assert.ok(top > 7 && top < 13, `bounced to ${top}`);
});

test('elastic that hangs over a corner pulls up what is tied to it', () => {
  const sim = setup({ solids: [LEDGE] });
  const circle = Array.from({ length: 61 }, (_, i) => ({ x: 0.7 + 0.4 * Math.cos(i * 0.10472), y: 0.5 + 0.4 * Math.sin(i * 0.10472) }));
  const { body } = sim.draw(circle);
  sim.cords.addBlot({ x: -2, y: 4.5 }, blot);
  const points = [{ x: -2, y: 4.5 }, { x: 0.8, y: 4.5 }, { x: 0.7, y: 0.9 }];
  const cord = sim.cords.add({ points, ink: ELASTIC, art, ties: [sim.cords.tieAt(points[0]), sim.cords.tieAt(points[2])] });
  assert.ok(cord.ties[1].stroke);
  sim.run(3, {}, () => cord.path && assert.ok(!cuts(cord.path)));
  assert.ok(body.translation().y > 0.6, `hangs at ${body.translation().y}`);
});
