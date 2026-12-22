import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { dip, INKS } from '../src/ink/inks.js';
import { Reserves } from '../src/ink/reserves.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { decode, encode } from '../src/replay/format.js';
import { Timeline } from '../src/replay/timeline.js';
import { WaterTrack } from '../src/replay/waterTrack.js';
import { levels } from '../src/levels/index.js';
import { playground } from '../src/levels/playground.js';
import { DROP, DROP_AREA, MOST_DROPS } from '../src/weather/paint.js';
import { WATER_DENSITY } from '../src/weather/pool.js';
import { drawnThing } from '../src/weather/things.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const path = (...points) => points.map(([x, y]) => ({ x, y }));
const FLAT = [[-20, -2], [20, -2], [20, 0], [-20, 0]];
const PIT = [[-20, -2], [20, -2], [20, 3], [6, 3], [6, 0], [0, 0], [0, 3], [-20, 3]];

before(loadPhysics);

/** Ground with this outline, and what can be drawn and painted on it. */
function page(ground, water) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const solids = [{ points: path(...ground) }];
  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(20, 1).setTranslation(0, -1).setFriction(0.9), fixed);
  const weather = new Weather({ solids, water, ink: { watercolor: 10 }, bounds: { top: 20, bottom: -10 } });
  const strokes = [];
  return {
    physics,
    weather,
    paint: weather.paint,
    draw(line, brush = 'thin') {
      const part = makePart(physics, shapeStroke(line), { ...dip('black'), ...(brush === 'thin' && { width: 0.1 }) });
      const stroke = { ...createBody(physics, [part]), parts: [part], welds: [] };
      strokes.push(stroke);
      return stroke;
    },
    pour(x, y, w, h) {
      for (let i = 0; i < w / DROP; i++) for (let j = 0; j < h / DROP; j++) weather.paint.add(x + i * DROP, y + j * DROP);
      return weather.paint.area * WATER_DENSITY;
    },
    run(seconds, each = () => {}) {
      for (let i = 0; i < seconds / DT; i++) {
        weather.update(DT, strokes.map(drawnThing));
        for (const { bend } of strokes) bend?.update(DT);
        physics.step(DT);
        weather.flow(DT, strokes.map(drawnThing));
        each(i);
      }
    },
  };
}

const heightsOf = ({ count, y }) => [...y.subarray(0, count)].sort((a, b) => a - b);

test('painting goes on when the page is full of water: the farthest drops make room', () => {
  const { paint, run } = page([[-20, -2], [20, -2], [20, 9], [14, 9], [14, 0], [0, 0], [0, 9], [-20, 9]]);
  for (let i = 0; i < MOST_DROPS; i++) paint.add(0.1 + (i % 98) * DROP, 0.08 + Math.floor(i / 98) * DROP);
  for (let i = 0; i < 40 && (paint.isMoving || !i); i++) run(1);
  run(1);
  assert.ok(!paint.isMoving);
  for (let i = 0; i < 50; i++) assert.ok(paint.hang(5 + (i % 10) * DROP, 6 + Math.floor(i / 10) * DROP, 0.5));
  paint.letGo();
  assert.equal(paint.count, MOST_DROPS);
  const above = () => heightsOf(paint).filter((y) => y > 5.9).length;
  assert.equal(above(), 50);
  run(1.5);
  assert.equal(above(), 0, 'they fall, also when all the other water was at rest');
});

test('painted water settles level and keeps its volume', () => {
  const { paint, pour, run } = page(PIT);
  pour(0.2, 0.2, 2.5, 2.4); // all on one side
  run(8);
  const want = paint.area / 6;
  const right = [];
  for (let i = 0; i < paint.count; i++) if (paint.x[i] > 5) right.push(paint.y[i]);
  const top = Math.max(...right) + DROP / 2;
  assert.ok(Math.abs(top - want) < 0.2, `it stands ${top.toFixed(2)} m deep, not ${want.toFixed(2)}`);
  assert.ok(heightsOf(paint)[0] > 0, 'none of it sinks into the ground');
  assert.ok(!paint.isMoving, 'it comes to rest');
});

test('a filled bucket weighs as much as it and its water, and none leaks', () => {
  const { paint, draw, pour, run, weather } = page(FLAT);
  const bucket = draw(path([-0.7, 1.9], [-0.65, 0.12], [0.65, 0.12], [0.7, 1.9]));
  run(0.5);
  const kg = pour(-0.45, 0.25, 0.9, 0.9);
  run(3);
  const felt = -weather.paint.pushesOn(bucket).reduce((sum, { fy }) => sum + fy, 0) / 20;
  assert.ok(Math.abs(felt - kg) < kg * 0.03, `it feels ${felt.toFixed(1)} kg of ${kg.toFixed(1)}`);
  for (let i = 0; i < paint.count; i++) assert.ok(Math.abs(paint.x[i]) < 0.8, 'every drop is still inside');
});

test('water stays in a closed shape that is thrown about', () => {
  const { physics, paint, draw, run } = page(FLAT);
  const loop = draw(Array.from({ length: 61 }, (_, i) => ({ x: Math.cos((i / 30) * Math.PI), y: 3 + Math.sin((i / 30) * Math.PI) })));
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) paint.add(i * DROP, 3 + j * DROP);
  run(3, (i) => {
    if (i % 30) return;
    const side = i % 60 ? 1 : -1;
    loop.body.setLinvel({ x: side * 16, y: 8 }, true);
    loop.body.setAngvel(side * 12, true);
  });
  const { x, y } = loop.body.translation();
  for (let i = 0; i < paint.count; i++) assert.ok(Math.hypot(paint.x[i] - x, paint.y[i] - y) < 1.05);
  physics.dispose();
});

test('a bowl floats in painted water, and a plain line sinks', () => {
  const { draw, pour, run, weather } = page(PIT);
  pour(0.2, 0.2, 5.6, 2);
  run(2);
  const bowl = draw(path([0.8, 2.8], [0.9, 2], [2.7, 2], [2.8, 2.8]));
  const line = draw(path([4, 2.4], [5.4, 3.2]), 'pen');
  run(7);
  // It bobs, so look at a whole second.
  let afloat = 0;
  run(1, () => (afloat += weather.isAfloat(bowl.body)));
  assert.ok(bowl.body.translation().y > 1.7, 'the bowl stays up');
  assert.ok(afloat > 45, `held up in ${afloat} of 60 steps`);
  assert.ok(line.body.translation().y < 1.6, `the line is at ${line.body.translation().y.toFixed(2)}`);
});

test('water that runs into a pool becomes part of it', () => {
  const { paint, pour, run, weather } = page(PIT, [{ x: 0, y: 1, w: 6 }]);
  const before = weather.pools[0].volume;
  pour(2, 2, 1, 1);
  const { area } = paint;
  run(2);
  assert.equal(paint.count, 0);
  assert.ok(Math.abs(weather.pools[0].volume - before - area) < 1e-6);
});

test('water painted in a dry pit stays there, also in a level that has a pond', () => {
  const ground = [[-40, -9], [30, -9], [30, 3], [6, 3], [6, 0], [4, 0], [4, 7], [3, 7], [3, 0], [0, 0], [0, 3], [-20, 3], [-24, -3], [-36, -3], [-40, 3]];
  const { paint, pour, run, weather } = page(ground, [{ x: -40, y: 0, w: 17 }]);
  const { volume } = weather.pools[0];
  pour(0.2, 0.2, 2.7, 4.5);
  const { count } = paint;
  run(4);
  assert.equal(paint.count, count);
  assert.ok(Math.abs(weather.pools[0].volume - volume) < 1e-6, 'the pond gets none of it');
  assert.equal(weather.poolAt(1.5, -0.05), undefined, 'the bed of the pit is dry');
});

test('dry land is dry in every level, also beside walls and on slopes', () => {
  for (const level of [playground, ...levels]) {
    const weather = new Weather(level, 20);
    const ponds = [level.water ?? []].flat();
    for (let x = level.bounds.left; x < level.bounds.right; x += 0.1) {
      if (ponds.some((pond) => x > pond.x - 0.2 && x < pond.x + pond.w + 0.2)) continue;
      for (let y = level.bounds.bottom; y < 12; y += 0.1) assert.ok(!weather.isUnderWater({ x, y }), `${level.name} is wet at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    }
  }
});

test('a little water that falls far slumps instead of bursting', () => {
  const { paint, pour, run } = page(PIT);
  pour(2.5, 3.5, 1, 1);
  let up = 0;
  run(3, () => {
    for (let i = 0; i < paint.count; i++) up = Math.max(up, paint.vy[i]);
  });
  assert.ok(up < 5, `it shoots up at ${up.toFixed(1)} m/s`);
  assert.ok(!paint.isMoving, 'it is at rest after three seconds');
});

test('calm water wakes up when the ground is erased', () => {
  const { paint, pour, run, weather } = page(PIT);
  pour(0.2, 0.2, 5.6, 0.8);
  run(5);
  const rest = heightsOf(paint)[0];
  run(1);
  assert.equal(heightsOf(paint)[0], rest, 'nothing moves while it is calm');
  weather.setGround([{ points: path([-20, -2], [20, -2], [20, 3], [6, 3], [6, 0], [4, 0], [4, -1], [3, -1], [3, 0], [0, 0], [0, 3], [-20, 3]) }]);
  run(2);
  assert.ok(heightsOf(paint)[0] < -0.8, 'it runs into the hole');
});

// A pond 8 m wide and 2 m deep, in ground that goes down to -8.
const POND_AT = { x: 0, y: 0, w: 8 };
const BANKS = [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [0, -2], [0, 1], [-20, 1]];
const cut = (weather, ...outlines) => weather.setGround(outlines.map((points) => ({ points: path(...points) })));
/** The bank with a tunnel out to the left, and a shaft at its end that goes up to 0.5 m over the pond. */
const TUNNEL = [
  [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [0, -2], [0, -1.8], [-3, -1.8], [-3, 0.5], [-3.8, 0.5], [-3.8, 1], [-20, 1]],
  [[-2.2, -1], [0, -1], [0, 1], [-2.2, 1]],
];

test('a pond is one body of water with a hole in its bank', () => {
  const { weather, paint, run } = page(BANKS, [POND_AT]);
  const [pool] = weather.pools;
  const before = pool.volume;
  cut(weather, ...TUNNEL);
  assert.equal(weather.isWet({ x: -1, y: -1.5 }), false);
  run(8);
  assert.ok(Math.abs(pool.volume - before) < 1e-6, 'no water is made or lost');
  assert.equal(paint.count, 0);
  for (const [x, y] of [[-0.1, -1.7], [-0.1, -1.1], [-1.5, -1.1], [-2.6, -1.5]]) assert.ok(weather.isWet({ x, y }), `dry at ${x}, ${y}`);
  const pond = pool.surfaceAt(4);
  assert.ok(pond < -0.2 && pond > -0.6, `the pond is at ${pond}`);
  assert.ok(Math.abs(pool.surfaceAt(-2.6) - pond) < 0.02, `water stands at ${pool.surfaceAt(-2.6)} in the shaft, and at ${pond} in the pond`);
  assert.ok(pool.flow.every((flow) => Math.abs(flow) < 0.02), 'it comes to rest');
});

test('water in a tunnel is where it was after a jump in a replay', () => {
  const { weather, run } = page(BANKS, [POND_AT]);
  const [pool] = weather.pools;
  cut(weather, ...TUNNEL);
  run(8);
  const before = [4, -2.6].map((x) => pool.surfaceAt(x));
  const { volume } = pool;
  weather.reset();
  run(1 / 60);
  assert.ok(Math.abs(pool.volume - volume) < 1e-6, 'a hole brings no water of its own');
  [4, -2.6].forEach((x, i) => assert.ok(Math.abs(pool.surfaceAt(x) - before[i]) < 0.03, `${pool.surfaceAt(x)}, not ${before[i]}`));
});

test('a hole under the bed of a pond fills up, and is dry before', () => {
  const { weather, run } = page(BANKS, [POND_AT]);
  // Down at x = 2 to 3, then to the right under the bed.
  cut(weather, [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [3, -2], [3, -2.6], [6, -2.6], [6, -3.4], [2, -3.4], [2, -2], [0, -2], [0, 1], [-20, 1]]);
  assert.equal(weather.isWet({ x: 5, y: -3 }), false);
  assert.equal(weather.isWet({ x: 5, y: -1 }), true);
  run(5);
  assert.ok(weather.isWet({ x: 5.8, y: -2.7 }), 'full to its ceiling');
  assert.ok(Math.abs(weather.pools[0].surfaceAt(5) + 3.8 / 8) < 0.03, `the pond is at ${weather.pools[0].surfaceAt(5)}`);
});

test('water that runs over an edge into a deeper hole stays there', () => {
  const { weather, run } = page(BANKS, [POND_AT]);
  const [pool] = weather.pools;
  cut(weather, [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [0, -2], [0, -0.5], [-1, -0.5], [-1, -6], [-4, -6], [-4, 1], [-20, 1]]);
  for (const jump of [false, true]) {
    if (jump) weather.reset();
    run(jump ? 1 / 60 : 30);
    assert.ok(Math.abs(pool.surfaceAt(4) + 0.5) < 0.05, `the pond is at ${pool.surfaceAt(4)}, down to the edge`);
    assert.ok(Math.abs(pool.surfaceAt(-2) - (-6 + 4 / 3)) < 0.15, `the hole is filled up to ${pool.surfaceAt(-2)}`);
  }
});

test('drops don\'t pass through thin ground', () => {
  const { paint, run } = page([[-20, -2], [20, -2], [20, 0], [-20, 0]]);
  paint.setGround([{ points: path([-3, 0], [3, 0], [3, 0.15], [-3, 0.15]) }]);
  for (let i = 0; i < 20; i++) paint.add(-1.4 + i * DROP, -0.1, 0, 6);
  run(0.1);
  assert.ok(Math.max(...paint.y.subarray(0, 20)) < 0, 'they bounce off its underside');
});

test('drops are saved in a replay and put back where they were', async () => {
  const drops = Array.from({ length: 300 }, (_, i) => [((i % 20) * 14) + 100, Math.floor(i / 20) * 14 + 50]).flat();
  const still = (names, value = 0) => Object.fromEntries(names.map((name) => [name, new Array(200).fill(value)]));
  const run = {
    v: 1, level: { ...levels[0], ink: { ...levels[0].ink, watercolor: 5 } }, share: 0.5, frames: 200, ticks: 200, exit: 199,
    player: still(['x', 'y', 'pose', 'speed', 'ledgeX', 'ledgeY', 'climb', 'left', 'right']),
    movers: [], bodies: [], lines: [], pours: [], events: [],
    paints: [{ at: 50, until: 200, ink: 'watercolor', width: 40, points: [100, 50], spent: 2000 }],
    water: [{ at: 50, all: false, points: drops }, { at: 120, all: true, points: drops.map((v, i) => (i % 2 ? v : v + 300)), pools: [50000] }],
  };
  delete run.level.name;
  delete run.level.hint;
  const { water, paints } = await decode(await encode(run));
  assert.deepEqual(water, run.water);
  const { paint, weather } = page(FLAT);
  const timeline = new Timeline({ ...run, paints });
  const track = new WaterTrack({ water }, timeline, weather);
  const [stop] = timeline.stops;
  track.show(stop.start - 0.1, 40, true);
  assert.equal(paint.count, 0);
  track.show(stop.start + stop.length * 0.501, 50, false);
  assert.equal(paint.count, 150);
  track.show(stop.start + stop.length, 51, false);
  assert.equal(paint.count, 300);
  track.show(3, 130, false);
  assert.equal(paint.count, 300);
  assert.ok(Math.min(...paint.x.subarray(0, 300)) > 3.6);
  track.show(3, 130, true);
  assert.equal(paint.count, 300);
});

test('one unit paints the water it should', () => {
  const reserves = new Reserves({ watercolor: 1 });
  const kg = reserves.areaLeft({ ...INKS.watercolor, id: 'watercolor' }) * WATER_DENSITY;
  assert.ok(Math.abs(kg - 55) < 1);
  assert.ok(DROP_AREA < 0.03);
});
