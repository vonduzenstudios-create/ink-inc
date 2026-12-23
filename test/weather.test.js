import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { dip } from '../src/ink/inks.js';
import { weldsBetween } from '../src/ink/parts.js';
import { createBody, makePart, shapeStroke, updateMass } from '../src/ink/stroke.js';
import { windowSeat } from '../src/levels/windowSeat.js';
import { AIR_DENSITY } from '../src/weather/air.js';
import { drawnThing } from '../src/weather/things.js';
import { Pool } from '../src/weather/pool.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const BED = -4;

before(loadPhysics);

const path = (...points) => points.map(([x, y]) => ({ x, y }));
const circle = (x, y, r) => Array.from({ length: 81 }, (_, i) => {
  const t = (i / 80) * Math.PI * 2;
  return { x: x + r * Math.cos(t), y: y + r * Math.sin(t) };
});

/** A basin from x = 0 to 40 with its water at y = 0, unless water is false. */
function basin({ winds = [], water = true, top = 20 } = {}) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  for (const [x, y, w, h] of [[20, BED - 1, 30, 1], [-1, 0, 1, 5], [41, 0, 1, 5]]) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(w, h).setTranslation(x, y), ground);
  }
  const solids = [{ points: path([-5, -10], [45, -10], [45, 3], [40, 3], [40, BED], [0, BED], [0, 3], [-5, 3]) }];
  const weather = new Weather({ water: water ? [{ x: 0, y: 0, w: 40 }] : [], winds, solids, bounds: { top } });
  const strokes = [];
  return {
    physics,
    weather,
    pool: weather.pools[0],
    draw(lines, brush = 'pen') {
      const parts = [];
      const welds = [];
      for (const line of lines) {
        const part = makePart(physics, shapeStroke(line), dip('black', brush));
        for (const other of parts) welds.push(...weldsBetween(part, other));
        parts.push(part);
      }
      const stroke = { ...createBody(physics, parts, welds), parts, welds };
      strokes.push(stroke);
      return stroke;
    },
    run(seconds, each = () => {}) {
      for (let i = 0; i < seconds / DT; i++) {
        weather.update(DT, strokes.map(drawnThing));
        for (const { bend } of strokes) bend?.update(DT);
        physics.step(DT);
        each();
      }
    },
    /** The space inside the drawings, in the order they were drawn. */
    insides: () => [...weather.shapes].map(({ silhouette }) => silhouette),
  };
}

test('hollow shapes float, while lines and filled shapes sink', () => {
  const { draw, run } = basin();
  const loop = draw([circle(8, 1.5, 1.2)]);
  const line = draw([path([14, 0.5], [18, 0.5])]);
  const full = draw([circle(30, 1, 0.7)]);
  full.parts[0].fill.pour(10, dip('black'));
  const mass = Math.PI * 0.79 ** 2 * 42;
  full.body.setAdditionalMassProperties(mass, { x: 0, y: 0 }, (mass * 0.79 ** 2) / 2, true);
  run(10);
  assert.ok(loop.body.translation().y > 0.2, `loop at ${loop.body.translation().y}`);
  assert.ok(line.body.translation().y < BED + 0.3, `line at ${line.body.translation().y}`);
  assert.ok(full.body.translation().y < BED + 1, `filled at ${full.body.translation().y}`);
});

test('floating things come to rest instead of feeding the waves', () => {
  const { draw, run, pool } = basin();
  const loop = draw([circle(12, 2, 1.2)]);
  run(20);
  let fastest = 0;
  run(5, () => (fastest = Math.max(fastest, Math.hypot(loop.body.linvel().x, loop.body.linvel().y - 0))));
  assert.ok(fastest < 0.45, `still moves at ${fastest}`);
  assert.ok(pool.highest - pool.mean < 0.12, 'calm water');
});

test('an open boat floats, and fills up and sinks once it is tipped over', () => {
  const { draw, run, pool, insides } = basin();
  const total = pool.volume;
  const boat = draw([path([8, 2], [8.3, 1], [12, 1], [12.3, 2])]);
  run(8);
  assert.ok(boat.body.translation().y > -0.5, 'floats');
  assert.equal(insides()[0].water, 0);
  assert.ok(insides()[0].isDry(0, 0.3), 'dry inside');
  boat.body.setRotation(1.5, true);
  run(8);
  assert.ok(boat.body.translation().y < -2, `sinks to ${boat.body.translation().y}`);
  assert.ok(Math.abs(pool.volume + insides()[0].water - total) < 1e-6, 'no water is made or lost');
});

test('water comes over the side of a boat, never standing over a part that is still dry', () => {
  const { draw, run, insides, pool } = basin();
  const boat = draw([path([8, 1], [8.3, -0.4], [12, -0.4], [12.3, 0.8]), path([10.5, -0.4], [10.3, 3])]);
  run(2);
  const [left, right] = insides()[0].hollows.toSorted((a, b) => a.from - b.from);
  assert.ok(!left.isRight && left.lip.x < right.lip.x, 'the left part fills over the left side');
  assert.ok(right.isRight, 'and the right part over the right side');
  // Hold it down so that its lower side is just under water.
  const sink = () => {
    const spill = Math.min(...insides()[0].hollows.map((hollow) => hollow.spill));
    boat.body.setTranslation({ x: boat.body.translation().x, y: pool.mean - 0.15 - spill }, true);
    boat.body.setLinvel({ x: 0, y: 0 }, true);
  };
  run(0.3, sink);
  const [inside] = insides();
  const filling = inside.hollows.reduce((a, b) => (a.pouring > b.pouring ? a : b));
  assert.ok(filling.pouring > 0 && filling.water < filling.capacity / 2, 'fills up bit by bit');
  const middle = (filling.from + filling.to) / 2;
  const [x, y] = [middle, filling.spill + 0.3];
  const over = [x * inside.cos + y * inside.sin, y * inside.cos - x * inside.sin];
  assert.ok(inside.isAbove(...over), 'dry right above it');
  filling.water = filling.capacity;
  assert.ok(!inside.isAbove(...over), 'under water once it is full');
});

test('water is calm around a boat right after jumping in a replay', () => {
  const { draw, run, weather, pool } = basin();
  draw([path([8, 2], [8.3, 0.4], [13, 0.4], [13.3, 2])]);
  run(8);
  weather.reset();
  let highest = -Infinity;
  run(2, () => (highest = Math.max(highest, pool.highest)));
  assert.ok(highest - pool.mean < 0.2, `rises by ${highest - pool.mean}`);
});

test('a cup carries water, which weighs it down until it is poured out', () => {
  const { physics, draw, run, insides, pool } = basin();
  const cup = draw([path([8, 5], [8.2, 3], [10.4, 3], [10.6, 5])], 'marker');
  run(DT);
  const empty = cup.body.mass();
  insides()[0].hollows[0].water = 1.5;
  cup.body.setRotation(0.1, true);
  run(2 * DT);
  assert.ok(Math.abs(cup.body.mass() - empty - 57) < 2, `carries ${cup.body.mass() - empty} kg`);
  const before = pool.volume;
  cup.body.setRotation(2.4, true);
  run(2 * DT);
  assert.ok(Math.abs(cup.body.mass() - empty) < 1, 'empty again');
  assert.ok(Math.abs(pool.volume - before - 1.5) < 1e-6, 'the water went into the pool');
  physics.dispose();
});

test('a sinking shape raises the water', () => {
  const { draw, run, pool } = basin();
  const before = pool.mean;
  draw([circle(20, 1, 1.5)]);
  run(15);
  assert.ok(pool.mean > before + 0.005 && pool.mean < before + 0.1, `rose by ${pool.mean - before}`);
});

/** The steady push of the wind on lines that are held still. */
function pushOn(lines) {
  const wind = { x: 0, y: -3, w: 40, h: 14, vx: 8 };
  const { weather, draw, physics } = basin({ winds: [wind], water: false });
  const strokes = lines.map((line) => draw([line], 'marker'));
  const homes = strokes.map(({ body }) => ({ ...body.translation() }));
  const sums = strokes.map(() => 0);
  for (let i = 0; i < 300; i++) {
    strokes.forEach(({ body }, k) => {
      body.setTranslation(homes[k]);
      body.setRotation(0);
      body.setLinvel({ x: 0, y: 0 });
      body.setAngvel(0);
    });
    weather.update(DT, strokes.map(drawnThing));
    if (i >= 200) strokes.forEach(({ body }, k) => (sums[k] += (body.linvel().x * body.mass()) / DT / 100));
  }
  physics.dispose();
  return { forces: sums, weather };
}

test('wind pushes a sail by its size, and there is shelter behind it', () => {
  const { forces: [small, behind], weather } = pushOn([path([15, 3.5], [15, 4.5]), path([17.5, 3.5], [17.5, 4.5])]);
  const { forces: [large] } = pushOn([path([15, 2], [15, 6])]);
  const expected = 0.5 * AIR_DENSITY * 2 * 64; // for one metre across a wind of 8 m/s
  assert.ok(Math.abs(small / expected - 1) < 0.25, `${small} for 1 m, not ${expected}`);
  assert.ok(Math.abs(large / expected / 4 - 1) < 0.25, `${large} for 4 m, not ${expected * 4}`);
  assert.ok(behind < small * 0.3, `${behind} behind a wall that takes ${small}`);
  assert.ok(weather.air.at(8, 4).x > 5, 'the wind blows on elsewhere');
});

test('a slanted board turns the wind upward', () => {
  const { weather } = pushOn([path([13, 2], [16, 5])]);
  assert.ok(weather.air.at(15, 5).y > 2, `rises at ${weather.air.at(15, 5).y}`);
});

test('a sail carries a boat along, and it goes slower than the wind', () => {
  const { draw, run } = basin({ winds: [{ x: 0, y: 0, w: 40, h: 9, vx: 10 }] });
  const hull = [[3, 1.1], [3.8, 0], [8.2, 0], [9, 1.1], [3, 1.1]];
  const boat = draw([path(...hull), path([6, 0.5], [6, 4.5])]);
  run(8);
  const { x } = boat.body.translation();
  assert.ok(x > 14 && x < 40, `sailed to ${x}`);
  assert.ok(Math.abs(boat.body.rotation()) < 0.6, 'upright');
});

test('things without a body, as in a recording, still stir the water', () => {
  const weather = new Weather({ water: [{ x: 0, y: 0, w: 20 }], solids: [{ points: path([-1, -9], [21, -9], [21, -3], [-1, -3]) }] });
  const key = {};
  for (let i = 0; i < 60; i++) {
    weather.update(DT, [{
      key, outlines: () => [{ points: circle(0, 0, 0.8).slice(0, -1), closed: true, width: 0.18 }],
      pose: { x: 10, y: 3 - i * 0.08, angle: 0 },
    }]);
  }
  assert.ok(weather.splashes.length > 0, 'splashes');
  assert.ok(weather.pools[0].highest > 0.05, 'waves');
  weather.reset();
  assert.ok(weather.pools[0].highest < 1e-9, 'calm after a reset');
});

/** Pour helium into every closed shape of a drawing, up to a share of its room. */
function inflate(stroke, share = 1) {
  for (const { fill } of stroke.parts) {
    if (!fill) continue;
    fill.pour(fill.area * share, dip('helium'));
  }
  updateMass(stroke);
  return stroke;
}

const heightOf = ({ body }) => body.translation().y;

test('helium lifts a shape by how much is in it, against how heavy the drawing is', () => {
  const rise = (brush, share, lines = [circle(20, 3, 1)]) => {
    const { draw, run } = basin({ water: false, top: 100 });
    const stroke = inflate(draw(lines, brush), share);
    const start = heightOf(stroke);
    run(3);
    return heightOf(stroke) - start;
  };
  const [empty, little, full] = [0, 0.2, 1].map((share) => rise('pen', share));
  assert.ok(empty < -1 && little < -1, `${empty} and ${little}: too little helium falls`);
  assert.ok(full > 3 && full < 15, `a full one floats up gently: ${full}`);
  assert.ok(rise('marker', 1) < 0, 'an outline can be too heavy');
  const string = path([20, 2], [20, 0.5]);
  const plank = path([18, 0.5], [22, 0.5]);
  assert.ok(rise('pen', 1, [circle(20, 3, 1), string, plank]) < 0, 'so can its load');
});

test('a balloon comes to rest below the top of the page', () => {
  const { draw, run } = basin({ water: false, top: 12 });
  const stroke = inflate(draw([circle(20, 0, 1)]));
  run(12);
  const y = heightOf(stroke);
  run(3);
  assert.ok(y > 8 && y < 12, `${y}`);
  assert.ok(Math.abs(heightOf(stroke) - y) < 0.05, 'still moving');
});

test('a balloon keeps its load below it', () => {
  const { draw, run } = basin({ water: false });
  const stroke = inflate(draw([circle(20, 0, 1.4), path([20, 1.4], [20, 3.4])])); // its string on top
  stroke.body.setAngvel(0.3, true);
  run(15);
  assert.ok(Math.cos(stroke.body.rotation()) < -0.95, `turned ${stroke.body.rotation()}`);
});

test('wind carries a balloon along', () => {
  const { draw, run } = basin({ water: false, top: 5, winds: [{ x: 0, y: -4, w: 40, h: 14, vx: 6 }] });
  const stroke = inflate(draw([circle(6, 2, 1)]));
  run(4);
  const { x } = stroke.body.linvel();
  assert.ok(x > 2.5 && x < 6.5, `${x} m/s`);
});

test('helium brings up what would sink', () => {
  const { draw, run } = basin();
  const plank = path([18, -3], [22, -3]);
  const weight = draw([circle(20, -1.9, 1), plank], 'marker');
  run(1);
  const deep = heightOf(weight);
  inflate(weight);
  run(6);
  assert.ok(heightOf(weight) > deep + 0.3, `${deep} to ${heightOf(weight)}`);
});

test('a pond with something over it has its water and its current all the same', () => {
  const ground = { points: path([-5, -10], [25, -10], [25, 3], [20, 3], [20, BED], [0, BED], [0, 3], [-5, 3]) };
  const stone = { points: path([5, 1.5], [15, 1.5], [15, 3], [5, 3]) };
  const weather = new Weather({ water: [{ x: 0, y: 0, w: 20, current: -1 }], solids: [ground, stone], bounds: { top: 20 } });
  const [pool] = weather.pools;
  assert.ok(Math.abs(pool.volume - 20 * -BED) < 1.5, `${pool.volume}`);
  assert.ok(Math.abs(pool.surfaceAt(10, -1)) < 0.05);
  assert.ok(pool.speedAt(10, -1) < -0.5, `${pool.speedAt(10, -1)}`);
});

test('closing the window of Window Seat sends its wind through the cave', () => {
  const inCave = (closed) => {
    const weather = new Weather(windowSeat);
    for (let i = 0; i < 400; i++) {
      if (closed) weather.air.block(17.8, 0, 17.8, 4.5);
      weather.air.update(DT);
    }
    return weather.air.at(22, -5).x;
  };
  assert.ok(Math.abs(inCave(false)) < 3, `${inCave(false)}`);
  assert.ok(inCave(true) > 6, `${inCave(true)}`);
});

test('ponds at different heights keep their own water', () => {
  const box = (left, bottom, right, top) => ({ points: [{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top }, { x: left, y: top }] });
  const solids = [box(-5, -10, 40, -4), box(-5, -4, 0, 0), box(10, -4, 20, 5), box(20, -4, 30, 2), box(30, -4, 40, 5)];
  const pool = new Pool([{ x: 0, y: -1, w: 10 }, { x: 20, y: 4, w: 10 }], solids, 20, { left: -5, right: 40, bottom: -10 });
  pool.makeRoom();
  assert.ok(Math.abs(pool.depthAt(5, -2) - 3) < 0.05, `low one ${pool.depthAt(5, -2)}`);
  assert.ok(Math.abs(pool.depthAt(25, 3) - 2) < 0.05, `high one ${pool.depthAt(25, 3)}`);
});

test('water that fell to the bottom of a deep shaft fills the shaft, not the end of the gallery', () => {
  // A lake to the right of a shaft of 10 m, with a gallery at its foot that has only one way in.
  const rock = [[-8, -14], [-8, 9], [-1, 9], [-1, 0], [8, 0], [8, -8], [2, -8], [2, -10], [10, -10], [10, 0], [30, 0], [30, 9], [38, 9], [38, -14]];
  const pool = new Pool([{ x: 10, y: 3, w: 20 }], [{ points: rock.reverse().map(([x, y]) => ({ x, y })) }], 20, { left: -2, right: 32, bottom: -12 });
  for (let i = 0; i < 1800; i++) pool.update(1 / 60);
  assert.ok(pool.depthAt(9, -9) > 9, `the shaft holds ${pool.depthAt(9, -9)} m`);
});
