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
import { DROP, DROP_AREA } from '../src/weather/paint.js';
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
    draw(line, brush = 'fine') {
      const part = makePart(physics, shapeStroke(line), { ...dip('black'), ...(brush === 'fine' && { width: 0.1 }) });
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
const all = ({ pools: [pool], paint }) => pool.volume + paint.area;

test('a pond fills a hole in its bank, and drops by what ran out', () => {
  const { weather, paint, run } = page(BANKS, [POND_AT]);
  const [pool] = weather.pools;
  assert.equal(paint.gates.length, 0, 'nothing leaks from a whole pond');
  const before = all(weather);
  // A tunnel out to the left, with a shaft at its end that goes up to 0.5 m over the pond.
  cut(weather, [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [0, -2], [0, -1.8], [-3, -1.8], [-3, 0.5], [-3.8, 0.5], [-3.8, 1], [-20, 1]], [[-2.2, -1], [0, -1], [0, 1], [-2.2, 1]]);
  assert.equal(weather.isWet({ x: -1, y: -1.5 }), false);
  run(8);
  assert.ok(Math.abs(all(weather) - before) < 1e-6, 'no water is made or lost');
  assert.ok(paint.area > 2.5, `only ${paint.area} m² ran out`);
  assert.ok(Math.abs(pool.mean - (16 - paint.area) / 8 + 2) < 0.02, `the pond is at ${pool.mean}`);
  const top = heightsOf(paint).at(-5);
  assert.ok(Math.abs(top - pool.mean) < 0.25, `water stands at ${top} in the shaft, and at ${pool.mean} in the pond`);
  assert.equal(paint.isMoving, false);
  const { count } = paint;
  run(2);
  assert.equal(paint.count, count, 'it stays as it is');
});

test('a hole under the bed of a pond fills up, and is dry before', () => {
  const { weather, paint, run } = page(BANKS, [POND_AT]);
  // Down at x = 2 to 3, then to the right under the bed.
  cut(weather, [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [3, -2], [3, -2.6], [6, -2.6], [6, -3.4], [2, -3.4], [2, -2], [0, -2], [0, 1], [-20, 1]]);
  assert.equal(weather.isWet({ x: 5, y: -3 }), false);
  assert.equal(weather.isWet({ x: 5, y: -1 }), true);
  run(5);
  assert.ok(Math.abs(paint.area - 2.4) < 0.3, `${paint.area} m² in a hole of 2.4`);
  assert.ok(paint.fullnessAt(5, -3) > 0.8);
});

test('water in a hole runs back when it stands higher than the pond', () => {
  const { weather, paint, run } = page(BANKS, [POND_AT]);
  cut(weather, [[-20, -8], [20, -8], [20, 1], [8, 1], [8, -2], [0, -2], [-3, -2], [-3, 1], [-20, 1]], [[-2, -1.2], [0, -1.2], [0, 1], [-2, 1]]);
  run(5);
  const before = all(weather);
  const { count } = paint;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) paint.add(-2.8 + i * DROP, 0.2 + j * DROP);
  run(10);
  assert.ok(paint.count < count + 20, `${paint.count - count} of 40 drops stayed`);
  assert.ok(Math.abs(all(weather) - before - 40 * DROP_AREA) < 1e-6);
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
