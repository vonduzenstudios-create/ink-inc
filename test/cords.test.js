import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { pushes, wrap } from '../src/ink/band.js';
import { Cords } from '../src/ink/cords.js';
import { brushOf } from '../src/ink/cut.js';
import { Glue } from '../src/ink/glue.js';
import { dist, pathLength } from '../src/ink/geometry.js';
import { BRUSHES, dip, INKS } from '../src/ink/inks.js';
import { Reserves } from '../src/ink/reserves.js';
import { cornersOf, tighten } from '../src/ink/route.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { Motor } from '../src/player/motor.js';
import { BODY } from '../src/player/tuning.js';

const DT = 1 / 60;
const CORD = dip('black', 'fineTip');
const art = { setShape() {}, tint() {}, dispose() {}, dry: () => false };
const PLENTY = 1000; // units of glue that never tear

before(loadPhysics);

/** A floor at y = 0, the player and an empty page. */
function setup({ spawn = { x: -20, y: 0.82 }, solids = [], movers = [] } = {}) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  world.createCollider(RAPIER.ColliderDesc.cuboid(100, 1).setTranslation(0, -1), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
  for (const { points: [a, , c] } of solids) {
    const box = RAPIER.ColliderDesc.cuboid((c.x - a.x) / 2, (c.y - a.y) / 2).setTranslation((a.x + c.x) / 2, (a.y + c.y) / 2);
    world.createCollider(box, world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));
  }
  const strokes = [];
  const motor = new Motor({ RAPIER, world, spawn, findRope: (at, reach) => cords.within(at, reach) });
  const glue = new Glue({ ink: { ...INKS.glue, id: 'glue' }, scene: new THREE.Scene(), physics, getStrokes: () => strokes });
  const cords = new Cords({ physics, getStrokes: () => strokes, getMovers: () => movers, getMotor: () => motor, solids, glue });
  physics.step(DT);
  const sim = {
    physics, strokes, motor, cords, glue, top: -Infinity, low: Infinity,
    get at() { return motor.body.translation(); },
    run(seconds, keys = {}, each = () => {}) {
      sim.top = -Infinity;
      sim.low = Infinity;
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        motor.update(DT, { x: 0, up: false, down: false, jumpHeld: false, ...keys, jumpPressed: i === 0 && Boolean(keys.jumpHeld), upPressed: i === 0 && Boolean(keys.up) });
        for (const { bend } of strokes) bend?.update(DT);
        cords.update(DT, -50);
        glue.fixedUpdate(DT);
        physics.step(DT);
        sim.top = Math.max(sim.top, sim.at.y);
        sim.low = Math.min(sim.low, sim.at.y);
        each(i * DT);
      }
    },
    /** Draw between points, tied to glue at the ends that are asked for. */
    tie(ink, points, ends = [true, true], units = PLENTY) {
      for (const [k, p] of [[0, points[0]], [1, points.at(-1)]]) if (ends[k]) glue.make([p], units);
      const ties = [cords.tieAt(points[0], ink), cords.tieAt(points.at(-1), { width: ink.width, from: points[0] })];
      return cords.add({ points, ink, art, ties });
    },
    draw(points, brush = 'pen') {
      const ink = dip('black', brush);
      const part = makePart(physics, shapeStroke(points), ink);
      const stroke = { ...createBody(physics, [part]), parts: [part] };
      strokes.push(stroke);
      glue.stick(stroke, glue.under(stroke, part));
      return stroke;
    },
  };
  return sim;
}

const stretch = ({ points, length }) => pathLength(points) / length;

test('a rope that is dragged off glue hangs straight down from it', () => {
  const sim = setup();
  const cord = sim.tie(CORD, [{ x: 0, y: 6 }, { x: 3, y: 6 }], [true, false]);
  assert.equal(cord.span, false);
  sim.run(12);
  const end = cord.points.at(-1);
  assert.ok(Math.abs(end.x) < 0.25 && Math.abs(end.y - 3) < 0.1, `ends at ${end.x}, ${end.y}`);
  assert.ok(stretch(cord) < 1.01);
});

test('a rope between two dabs of glue carries the player without stretching or collapsing', () => {
  const sim = setup({ spawn: { x: 1, y: 5.5 } });
  const cord = sim.tie(CORD, [{ x: -2, y: 6 }, { x: 1, y: 5.3 }, { x: 4, y: 6 }]);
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
  const cord = sim.tie(CORD, [{ x: 0, y: 9 }, { x: 0, y: 2.5 }], [true, false]);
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
    sim.tie(CORD, [{ x: -2.5, y: 3 }, { x: 2.5, y: 3 }]);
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

test('elastic holds what falls onto it from high up, also when it sags by more than their height', () => {
  const sim = setup({ spawn: { x: 0, y: 16 } });
  sim.tie(CORD, [{ x: -5, y: 6 }, { x: 5, y: 6 }]);
  sim.run(1.5);
  assert.ok(sim.low < 6 - BODY.halfHeight, `sank to ${sim.low}`);
  assert.ok(sim.low > 1.5, `sank to ${sim.low}`);
  sim.run(3);
  assert.ok(sim.low > 4, `ended up at ${sim.low}`);
});

test('the player can jump up through elastic', () => {
  const sim = setup({ spawn: { x: 0, y: 0.82 } });
  sim.tie(CORD, [{ x: -2, y: 2 }, { x: 2, y: 2 }]);
  sim.run(0.3);
  sim.run(0.35, { jumpHeld: true });
  assert.ok(sim.top > 3, `reached ${sim.top}`);
});

test('a ball bounces on elastic, and a car is pulled by it', () => {
  const sim = setup();
  sim.tie(CORD, [{ x: -2, y: 2 }, { x: 2, y: 2 }]);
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
  const bridge = sim.draw([{ x: -1.5, y: 5 }, { x: 3.5, y: 5 }]);
  sim.tie(CORD, [{ x: -1.5, y: 9 }, { x: -1.5, y: 5 }], [true, false]);
  sim.tie(CORD, [{ x: 3.5, y: 9 }, { x: 3.5, y: 5 }], [true, false]);
  const hanging = sim.tie(CORD, [{ x: 1, y: 5 }, { x: 1, y: 2 }], [false, false]);
  assert.ok(hanging.ties[0].stroke === bridge && !hanging.ties[1]);
  sim.run(10);
  assert.equal(sim.motor.state, 'rope');
  assert.ok(Math.abs(bridge.body.translation().y - 5) < 0.6, `bridge at ${bridge.body.translation().y}`);
  assert.ok(Math.abs(bridge.body.angvel()) < 0.5);
});

test('a rope lies on the floor and does not sink into it', () => {
  const sim = setup();
  const cord = sim.tie(CORD, [{ x: 0, y: 2 }, { x: 5, y: 2 }], [true, false]);
  sim.run(6);
  assert.ok(Math.min(...cord.points.map(({ y }) => y)) > 0.02);
  assert.ok(stretch(cord) < 1.05);
});

test('limp lines are never solid, and nor is glue', () => {
  assert.deepEqual(Object.keys(BRUSHES).filter((id) => dip('black', id).limp), ['fineTip']);
  const sim = setup({ spawn: { x: 0, y: 5 } });
  sim.glue.make([{ x: 0, y: 3 }], PLENTY);
  sim.run(1);
  assert.ok(sim.at.y < BODY.halfHeight + 0.05, 'fell past the glue');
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
  const cord = sim.tie(CORD, [{ x: -1.5, y: 4.3 }, { x: 4, y: 4.3 }]);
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

test('a straight line does not pull at something loose, but one drawing can carry a trampoline', () => {
  const sim = setup();
  sim.glue.make([{ x: 6, y: 5 }], PLENTY);
  const { body } = sim.draw(Array.from({ length: 61 }, (_, i) => ({ x: 0.5 * Math.cos(i * 0.10472), y: 0.6 + 0.5 * Math.sin(i * 0.10472) })));
  sim.run(0.5);
  const from = body.translation().x;
  const points = [{ x: 0, y: 1.1 }, { x: 6, y: 5 }];
  const cord = sim.cords.add({ points, ink: CORD, art, ties: points.map((p) => sim.cords.tieAt(p, CORD)) });
  assert.ok(cord.span && !cord.tight);
  let fastest = 0;
  sim.run(3, {}, () => (fastest = Math.max(fastest, Math.hypot(body.linvel().x, body.linvel().y))));
  assert.ok(Math.abs(body.translation().x - from) < 0.6 && fastest < 1, `moved ${body.translation().x - from} m at ${fastest} m/s`);

  const frame = sim.draw([{ x: -8, y: 3 }, { x: -8, y: 1 }, { x: -4, y: 1 }, { x: -4, y: 3 }]);
  const across = [{ x: -8, y: 3 }, { x: -4, y: 3 }];
  const band = sim.cords.add({ points: across, ink: CORD, art, ties: across.map((p) => sim.cords.tieAt(p, CORD)) });
  assert.ok(band.tight && band.ties.every(({ stroke }) => stroke === frame));
});

test('a trampoline goes slack once what it is tied to comes loose', () => {
  const sim = setup();
  const patch = sim.glue.make([{ x: 0, y: 6 }], PLENTY);
  sim.glue.make([{ x: 5, y: 6 }], PLENTY);
  const bar = sim.draw([{ x: 0, y: 6 }, { x: 0, y: 4 }]);
  const points = [{ x: 0, y: 4.2 }, { x: 5, y: 6 }];
  const band = sim.cords.add({ points, ink: CORD, art, ties: points.map((p) => sim.cords.tieAt(p, CORD)) });
  assert.ok(band.tight && band.ties[0].stroke === bar);
  sim.glue.melt([patch]);
  sim.run(0.5);
  const [rope] = sim.cords.list;
  assert.ok(sim.cords.list.length === 1 && !rope.tight && rope.span && band.gone);
  sim.run(2);
  assert.ok(Math.hypot(bar.body.linvel().x, bar.body.linvel().y) < 6);
});

/** A 3 m plank with its middle in glue. Gives the seconds until it falls with the player on it, or Infinity. */
function holds(units, { brush, x = 0, alone = false } = {}) {
  const sim = setup({ spawn: alone ? undefined : { x, y: 6 } });
  sim.glue.make([{ x: 0, y: 4 }], units);
  const { body } = sim.draw([{ x: -1.5, y: 4 }, { x: 1.5, y: 4 }], brush);
  let stood = alone ? 0 : null;
  let fell = Infinity;
  sim.run(8, {}, (t) => {
    if (stood === null && sim.motor.state === 'ground') stood = t;
    if (fell === Infinity && !body.isFixed()) fell = t;
  });
  return fell - stood;
}

test('a drawing sticks in mid-air where it is drawn over glue', () => {
  assert.equal(holds(1, { alone: true }), Infinity);
  const sim = setup();
  sim.glue.make([{ x: 0, y: 4 }], 1);
  const beside = sim.draw([{ x: 1, y: 4 }, { x: 3, y: 4 }]);
  sim.run(1);
  assert.ok(beside.body.translation().y < 1, 'fell');
  // Glue brushed over something sticks it too.
  const { x, y } = beside.body.translation();
  sim.glue.make([{ x, y }], 1);
  assert.ok(beside.body.isFixed());
});

test('a platform on a dab of glue falls soon after the player lands on it, and more glue lasts longer', () => {
  const times = [1, 1.5, 2].map((units) => holds(units));
  assert.ok(times[0] > 0.35 && times[0] < 1.2, `one dab holds for ${times[0]} s`);
  assert.ok(times[1] > times[0] && times[2] > times[1], times.join());
  assert.equal(holds(4), Infinity);
  assert.ok(holds(2, { x: 1.2 }) < times[2], 'less at the far end of it');
});

test('something too heavy for its glue falls soon after it is drawn', () => {
  const sim = setup();
  const patch = sim.glue.make([{ x: 0, y: 6 }], 0.5);
  const { body } = sim.draw([{ x: -4, y: 6 }, { x: 4, y: 6 }]);
  assert.ok(body.isFixed());
  sim.run(0.25);
  assert.ok(patch.wear > 0 && body.isFixed(), 'warns first');
  sim.run(1.5);
  assert.ok(patch.gone && body.translation().y < 3, `at ${body.translation().y}`);
});

test('a stuck line bends under the player but keeps its place in the glue', () => {
  const sim = setup({ spawn: { x: 2.8, y: 5.5 } });
  sim.glue.make([{ x: -0.5, y: 4 }, { x: 0.5, y: 4 }], PLENTY);
  const { bend, body, parts: [part] } = sim.draw([{ x: -0.5, y: 4 }, { x: 3.5, y: 4 }]);
  sim.run(2);
  assert.equal(sim.motor.state, 'ground');
  const points = bend.pointsOf(part).map((p) => ({ x: p.x + body.translation().x, y: p.y + body.translation().y }));
  assert.ok(Math.abs(points[4].y - 4) < 0.1, `glued at ${points[4].y}`);
  assert.ok(points.at(-1).y < 3.97 && points.at(-1).y > 3.2, `tip at ${points.at(-1).y}`);
});

test('a dab holds a swinging player on a rope, and a bouncing one on elastic, for a while', () => {
  const swing = setup({ spawn: { x: 0, y: 3.2 } });
  const rope = swing.tie(CORD, [{ x: 0, y: 6 }, { x: 0, y: 2.5 }], [true, false], 1);
  let hung = 0;
  swing.run(8, {}, () => (hung += rope.ties[0] && swing.motor.state === 'rope' ? DT : 0));
  assert.ok(hung > 6, `hung for ${hung} s`);
  const bounce = setup({ spawn: { x: 0, y: 5 } });
  const band = bounce.tie(CORD, [{ x: -2, y: 3 }, { x: 2, y: 3 }], [true, true], 1);
  let tied = 0;
  bounce.run(12, { jumpHeld: true }, () => (tied += band.span ? DT : 0));
  assert.ok(tied > 4 && tied < 12, `held for ${tied} s`);
});

test('ground that is taken away lets go of what was tied to it', () => {
  const sim = setup({ solids: [LEDGE] });
  const cord = sim.cords.add({ points: [{ x: 0, y: 3 }, { x: 3, y: 3 }], ink: CORD, art, ties: [sim.cords.tieAt({ x: 0.05, y: 3 }), null] });
  assert.ok(cord.ties[0].ground);
  sim.cords.reshape([LEDGE]);
  assert.ok(cord.ties[0]);
  sim.cords.reshape([]);
  assert.equal(cord.ties[0], null);
});

test('a rope stays tied to a piece of ground that comes loose, and to the half it is on when that is cut', () => {
  const movers = [];
  const sim = setup({ solids: [LEDGE], movers });
  const { RAPIER, world } = sim.physics;
  const place = { x: 0.05, y: 3 };
  const cord = sim.cords.add({ points: [{ x: 0, y: 3 }, { x: 3, y: 3 }], ink: CORD, art, ties: [sim.cords.tieAt(place), null] });
  const add = (from, to) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(place.x, place.y));
    movers.push({ body, outline: [{ x: from, y: -1 }, { x: to, y: -1 }, { x: to, y: 1 }, { x: from, y: 1 }] });
    return movers.at(-1);
  };
  const whole = add(-2, 1);
  sim.cords.reshape([]);
  assert.equal(cord.ties[0].body, whole.body);
  const half = add(-0.5, 1);
  whole.outline = [{ x: -2, y: -1 }, { x: -1, y: -1 }, { x: -1, y: 1 }, { x: -2, y: 1 }];
  sim.cords.reshape([]);
  assert.equal(cord.ties[0].body, half.body);
  world.removeRigidBody(half.body);
  movers.pop();
  sim.cords.reshape([]);
  assert.equal(cord.ties[0], null);
});

test('a line is only tight when it was drawn straight between two ties', () => {
  const sim = setup();
  const tight = (points, ends) => sim.tie(CORD, points, ends).tight;
  const [a, b] = [{ x: 0, y: 5 }, { x: 5, y: 5 }];
  assert.ok(tight([a, b]));
  assert.ok(tight([a, { x: 2, y: 5.2 }, { x: 3, y: 4.8 }, b]), 'a hand is never quite steady');
  assert.ok(!tight([a, { x: 2.5, y: 4 }, b]), 'drawn with a sag');
  assert.ok(!tight([{ x: 10, y: 5 }, { x: 15, y: 5 }], [true, false]), 'one end is loose');
});

test('the player holds on to a tight line from below, crosses it, and climbs a steep one', () => {
  const sim = setup({ spawn: { x: 0, y: 0.82 } });
  const cord = sim.tie(CORD, [{ x: -1, y: 3 }, { x: 5, y: 3 }]);
  assert.ok(cord.tight);
  sim.run(1, { jumpHeld: true });
  assert.equal(sim.motor.state, 'cross');
  sim.run(1);
  assert.ok(sim.at.y > 1.6, `sags to ${sim.at.y}`);
  const { x } = sim.at;
  sim.run(1, { x: 1 });
  assert.ok(sim.at.x > x + 1.5, `crossed ${sim.at.x - x} m`);
  // Leaping off throws them over it, and then they land on top.
  sim.run(0.8, { jumpHeld: true });
  assert.equal(sim.motor.state, 'air');

  sim.run(3);
  assert.ok(sim.at.y > 2.8 && sim.motor.state === 'air', `ends at ${sim.at.y}, ${sim.motor.state}`);

  const wall = setup({ spawn: { x: 0, y: 3 } });
  assert.ok(wall.tie(CORD, [{ x: 0, y: 9 }, { x: 0.3, y: 1 }]).tight);
  wall.run(1);
  assert.equal(wall.motor.state, 'rope');
  const { y } = wall.at;
  wall.run(0.5, { up: true });
  assert.ok(wall.at.y > y + 1, `climbed ${wall.at.y - y} m`);
});

test('a rope that is cut below the player still holds them, and above them it falls with them', () => {
  const sim = setup({ spawn: { x: 0, y: 4 } });
  sim.tie(CORD, [{ x: 0, y: 8 }, { x: 0, y: 1 }], [true, false]);
  sim.run(0.2, { up: true });
  assert.equal(sim.motor.state, 'rope');
  const cut = (y) => sim.cords.cut(brushOf([[{ x: sim.motor.rope.point.x, y }]], 0.8), () => art);
  const { y } = sim.at;
  assert.ok(y > 3 && y < 5.5, `${y}`);
  cut(1.8);
  sim.run(0.5);
  assert.equal(sim.motor.state, 'rope');
  assert.ok(Math.abs(sim.at.y - y) < 0.1);
  assert.deepEqual(sim.cords.list.map(({ ties }) => ties.map(Boolean)), [[true, false], [false, false]].slice(0, sim.cords.list.length));
  cut(7.2);
  sim.run(1.5);
  assert.equal(sim.motor.state, 'ground');
});

test('a trampoline that is cut is two slack ropes', () => {
  const sim = setup();
  const cord = sim.tie(CORD, [{ x: 0, y: 4 }, { x: 5, y: 4 }]);
  assert.ok(cord.tight);
  assert.ok(Math.abs(sim.cords.sizeUnder(brushOf([[{ x: 3, y: 4 }]], 0.8)) - 0.8 * CORD.width) < 0.005);
  sim.cords.cut(brushOf([[{ x: 3, y: 4 }]], 0.8), () => art);
  sim.run(3);
  assert.deepEqual(sim.cords.list.map(({ tight, ties }) => [tight, ...ties.map(Boolean)]), [[false, true, false], [false, false, true]]);
  assert.ok(sim.cords.list[0].points.at(-1).y < 2);
});

/** Glue from a brush that has 16 units. */
function brush() {
  const reserves = new Reserves({ glue: 16 });
  const physics = createPhysics();
  const glue = new Glue({ ink: { ...INKS.glue, id: 'glue' }, reserves, scene: new THREE.Scene(), physics, getStrokes: () => [] });
  return {
    glue,
    used: () => 16 - reserves.left.glue,
    stroke([from, ...rest], seconds = 0) {
      glue.press(from);
      for (const p of rest) glue.move(p);
      for (let t = 0; t < seconds; t += DT) glue.hold(DT);
      const { promise } = glue;
      glue.release();
      return promise;
    },
  };
}

test('painting over glue makes the same patch stronger, up to a limit', () => {
  const { glue, used, stroke } = brush();
  const at = { x: 0, y: 3 };
  stroke([at]);
  assert.deepEqual([glue.patches.length, glue.patches[0].strength, used()], [1, 40, 1]);
  stroke([{ x: 0.1, y: 3 }]);
  assert.deepEqual([glue.patches.length, glue.patches[0].strength, used()], [1, 80, 2]);
  assert.ok(stroke([at], 6).isFull);
  assert.equal(glue.patches.length, 1);
  assert.ok(Math.abs(glue.patches[0].strength - 120) < 0.01 && Math.abs(used() - 3) < 0.001, `${glue.patches[0].strength} kg`);
  stroke([at]);
  assert.ok(Math.abs(used() - 3) < 0.001, 'a full patch takes no more');
});

test('a second pass along a line of glue doubles it, and going past its end adds a patch', () => {
  const { glue, used, stroke } = brush();
  const [a, b] = [{ x: 0, y: 3 }, { x: 2, y: 3 }];
  stroke([a, b]);
  assert.ok(Math.abs(used() - 5) < 0.01);
  const once = glue.patches[0].strength;
  stroke([a, b]);
  assert.equal(glue.patches.length, 1);
  assert.ok(Math.abs(glue.patches[0].strength / once - 2) < 0.15, `${once} to ${glue.patches[0].strength}`);
  stroke([a, b, { x: 3, y: 3 }]);
  assert.equal(glue.patches.length, 2);
  const total = glue.patches.reduce((sum, { units }) => sum + units, 0);
  assert.ok(Math.abs(total - used()) < 1e-6, 'all of the glue is on the page');
  // Back and forth in one stroke counts as well.
  const again = brush();
  again.stroke([a, b, a]);
  assert.ok(again.glue.patches[0].strength > once * 1.6 && again.glue.patches.length === 1);
});

test('a line drawn close to glue snaps to it, and stays straight', () => {
  const sim = setup();
  for (const x of [0, 5]) sim.glue.make([{ x, y: 5 }], PLENTY);
  const [a, b] = [{ x: 0.2, y: 4.4 }, { x: 5.1, y: 4.4 }];
  assert.equal(sim.cords.tieAt(a, CORD), null);
  const ties = [sim.cords.tieAt(a, { ...CORD, snap: true })];
  ties.push(sim.cords.tieAt(b, { ...CORD, snap: true, from: ties[0].at }));
  assert.deepEqual(ties.map(({ at }) => at), [{ x: 0, y: 5 }, { x: 5, y: 5 }]);
  const points = sim.cords.snapped([a, { x: 2.5, y: 4.4 }, b], ties);
  assert.ok(sim.cords.add({ points, ink: CORD, art, ties }).tight);
  // Not from far away, and a short rope isn't pulled back to where it started.
  assert.equal(sim.cords.tieAt({ x: 2, y: 5 }, { ...CORD, snap: true }), null);
  assert.equal(sim.cords.tieAt({ x: 0.3, y: 4.4 }, { ...CORD, snap: true, from: { x: 0, y: 5 } }), null);
});

const circle = (x, y, r) => Array.from({ length: 61 }, (_, i) => ({ x: x - r * Math.sin(i * 0.10472), y: y + r * Math.cos(i * 0.10472) }));
const POST = { points: [{ x: 4, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 8 }, { x: 4, y: 8 }] };
const hang = (sim, stroke) => sim.cords.hangOn(stroke, stroke.parts[0], () => art);

test('a line drawn from the loose end of another makes that one longer, from either side', () => {
  for (const backward of [false, true]) {
    const sim = setup();
    const rope = sim.tie(CORD, [{ x: 0, y: 8 }, { x: 0, y: 6 }], [true, false]);
    sim.run(1);
    const end = rope.points.at(-1);
    const drawn = [{ x: end.x + 0.1, y: end.y - 0.1 }, { x: 0, y: 3 }];
    if (backward) drawn.reverse();
    const ties = [sim.cords.tieAt(drawn[0], CORD)];
    ties.push(sim.cords.tieAt(drawn[1], { ...CORD, from: drawn[0], start: ties[0] }));
    assert.equal(ties[Number(backward)].rope, rope);
    const cord = sim.cords.add({ points: drawn, ink: CORD, art, ties });
    assert.deepEqual(sim.cords.list, [cord]);
    assert.ok(Math.abs(cord.length - 5) < 0.2, `${cord.length} m long`);
    sim.run(4);
    const loose = cord.points.at(backward ? 0 : -1);
    assert.ok(Math.abs(loose.y - 3) < 0.25, `hangs down to ${loose.y}`);
    assert.ok(cord.ties[Number(backward)].glue && !cord.ties[1 - Number(backward)]);
  }
});

test('the player keeps hold of a rope that is made longer', () => {
  const sim = setup({ spawn: { x: 0, y: 5 } });
  const rope = sim.tie(CORD, [{ x: 0, y: 9 }, { x: 0, y: 4 }], [true, false]);
  sim.run(1);
  assert.equal(sim.motor.state, 'rope');
  const { y } = sim.at;
  const end = rope.points.at(-1);
  sim.cords.add({ points: [end, { x: end.x, y: 2 }], ink: CORD, art, ties: [sim.cords.tieAt(end, CORD), null] });
  sim.run(1);
  assert.ok(sim.motor.state === 'rope' && Math.abs(sim.at.y - y) < 0.1);
});

test('a shape drawn against the loose end of a rope hangs from it, however heavy it is', () => {
  const sim = setup();
  const rope = sim.tie(CORD, [{ x: 0, y: 9 }, { x: 0, y: 5 }], [true, false]);
  sim.run(1);
  const ball = sim.draw(circle(0, 4.1, 0.8), 'marker');
  assert.equal(hang(sim, ball).length, 1);
  assert.equal(sim.cords.list.length, 1);
  assert.ok(sim.cords.list[0] !== rope && sim.cords.list[0].ties[1].stroke === ball);
  ball.body.setAdditionalMass(300, true);
  sim.run(4);
  assert.ok(Math.abs(ball.body.translation().y - 4.1) < 0.4, `at ${ball.body.translation().y}`);
  assert.ok(Math.hypot(ball.body.linvel().x, ball.body.linvel().y) < 0.2, `moves at ${JSON.stringify([ball.body.linvel(), ball.body.angvel()])}`);
  assert.equal(hang(sim, ball).length, 0, 'only once');
});

test('a shape drawn over the middle of a rope hangs there, and the rest hangs from it', () => {
  const sim = setup();
  sim.tie(CORD, [{ x: 0, y: 9 }, { x: 0, y: 3 }], [true, false]);
  sim.run(1);
  const bar = sim.draw([{ x: -1, y: 6 }, { x: 1, y: 6 }]);
  hang(sim, bar);
  const { list } = sim.cords;
  assert.equal(list.length, 2);
  assert.ok(Math.abs(list[0].length - 3) < 0.2 && Math.abs(list[1].length - 3) < 0.2, list.map(({ length }) => length).join());
  sim.run(4);
  assert.ok(Math.abs(bar.body.translation().y - 6) < 0.3, `at ${bar.body.translation().y}`);
  assert.ok(Math.abs(list[1].points.at(-1).y - 3) < 0.5);
  // A trampoline is there to bounce on, so nothing is tied to that.
  const tight = setup();
  tight.tie(CORD, [{ x: -3, y: 4 }, { x: 3, y: 4 }]);
  assert.equal(hang(tight, tight.draw([{ x: 0, y: 3 }, { x: 0, y: 5 }])).length, 0);
});

/** A rope from a ball at the left over a post to one at the right. */
function pulley(left, right) {
  const sim = setup({ solids: [POST] });
  const a = sim.draw(circle(2, 0.7, 0.5));
  const b = sim.draw(circle(7.5, 6, 0.7));
  a.body.setAdditionalMass(left, true);
  b.body.setAdditionalMass(right, true);
  const points = [{ x: 2, y: 1.3 }, { x: 3.7, y: 8.3 }, { x: 6.3, y: 8.3 }, { x: 7.5, y: 6.8 }];
  const cord = sim.cords.add({ points, ink: CORD, art, ties: points.filter((_, i) => i % 3 === 0).map((p) => sim.cords.tieAt(p, CORD)) });
  assert.ok(cord.ties[0].stroke === a && cord.ties[1].stroke === b && !cord.tight);
  return { sim, a, b, cord };
}

test('over a post, the heavier side of a rope sinks and lifts the other, and then both hang still', () => {
  const { sim, a, b, cord } = pulley(10, 60);
  let fastest = 0;
  sim.run(8, {}, () => (fastest = Math.max(fastest, Math.hypot(a.body.linvel().x, a.body.linvel().y))));
  assert.ok(a.body.translation().y > 3, `lifted to ${a.body.translation().y}`);
  assert.ok(b.body.translation().y < 1.2);
  assert.ok(fastest < 7, `flung up at ${fastest} m/s`);
  assert.ok(stretch(cord) < 1.03, `stretched to ${stretch(cord)}`);
  assert.ok(!cord.points.some(({ x, y }) => x > 4.02 && x < 5.98 && y < 7.95), 'cuts the post');
  const heights = [];
  sim.run(2, {}, () => heights.push(a.body.translation().y));
  const jumps = heights.slice(1).map((y, i) => Math.abs(y - heights[i]));
  assert.ok(Math.max(...jumps) < 0.01 && Math.max(...heights) - Math.min(...heights) < 0.15, `shakes by ${Math.max(...jumps)} m, between ${Math.min(...heights)} and ${Math.max(...heights)}`);
  // Without the rope it falls.
  sim.cords.clear();
  sim.run(2);
  assert.ok(a.body.translation().y < 1);
});

test('a lighter weight does not lift a heavier one', () => {
  const { sim, a, b } = pulley(100, 10);
  sim.run(6);
  assert.ok(a.body.translation().y < 0.8 && b.body.translation().y > 1.5, `${a.body.translation().y}, ${b.body.translation().y}`);
});

test('a rope that lies over a post stays there while its end is loose', () => {
  const sim = setup({ solids: [POST] });
  const ball = sim.draw(circle(2, 0.7, 0.5));
  const points = [{ x: 2, y: 1.3 }, { x: 3.7, y: 8.3 }, { x: 6.3, y: 8.3 }, { x: 6.5, y: 5 }];
  const cord = sim.cords.add({ points, ink: CORD, art, ties: [sim.cords.tieAt(points[0], CORD), null] });
  assert.equal(cord.ties[0].stroke, ball);
  sim.run(8);
  const { x, y } = cord.points.at(-1);
  assert.ok(x > 6 && y < 6.5 && y > 3, `ends at ${x}, ${y}`);
});

test('a rope with a loose end does not fly apart, however heavy what falls on its other end is', () => {
  for (const kg of [30, 300, 600]) {
    const sim = setup({ solids: [POST] });
    const ball = sim.draw(circle(2.4, 5, 0.6));
    ball.body.setAdditionalMass(kg, true);
    const points = [{ x: 2.4, y: 5.65 }, { x: 3.6, y: 8.3 }, { x: 6.1, y: 8.2 }, { x: 6.2, y: 2 }];
    const cord = sim.cords.add({ points, ink: CORD, art, ties: [sim.cords.tieAt(points[0], CORD), null] });
    let longest = 0;
    sim.run(4, {}, () => {
      const { points: at } = cord;
      longest = Math.max(longest, ...at.slice(1).map((p, i) => dist(p, at[i]) / cord.chain.spacing));
    });
    assert.ok(longest < 1.8, `with ${kg} kg a piece got ${longest} times as long`);
    const { y } = ball.body.translation();
    assert.ok(y > 3 && y < 5, `${kg} kg hangs at ${y}`);
  }
});

test('a line snaps to something loose from further away than to the ground, and to nothing far away', () => {
  const sim = setup({ solids: [POST] });
  const ball = sim.draw(circle(2, 0.7, 0.5));
  const ink = { ...CORD, snap: true };
  const tie = sim.cords.tieAt({ x: 2, y: 1.6 }, ink);
  assert.ok(tie.stroke === ball && tie.snapped);
  assert.ok(sim.cords.tieAt({ x: 3.78, y: 5 }, ink)?.snapped);
  assert.equal(sim.cords.tieAt({ x: 3.6, y: 5 }, ink), null);
  assert.equal(sim.cords.tieAt({ x: 2, y: 1.9 }, ink), null);
  // The line stops just short of it, because it can't lie inside of something solid.
  const [end] = sim.cords.snapped([{ x: 2, y: 1.6 }, { x: 2, y: 4 }], [tie, null]);
  assert.ok(end.y > 1.24 && end.y < 1.36, `${end.y}`);
});
