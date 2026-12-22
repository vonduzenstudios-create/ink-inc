import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { steepest, Tilt } from '../src/core/tilt.js';
import { Chain } from '../src/ink/chain.js';
import { firstStroke } from '../src/levels/firstStroke.js';
import { decode, encode, packPose, PLAYER_TRACKS, TILT, VERSION } from '../src/replay/format.js';
import { Weather } from '../src/weather/weather.js';

const DT = 1 / 60;
const FULL = steepest();

before(loadPhysics);

const path = (...points) => points.map(([x, y]) => ({ x, y }));
const near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what ?? ''} ${a} is not within ${off} of ${b}`);

/** A crate on a long floor, on a page that can be tipped. */
function floor(spec = true) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(100, 1).setTranslation(0, -1).setFriction(0.9), ground);
  const crate = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.5));
  const collider = world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5).setDensity(30).setFriction(0.6), crate);
  const tilt = new Tilt(spec, physics);
  const run = (seconds, lean, each = () => {}) => {
    for (let i = 0; i < seconds / DT; i++) {
      tilt.update(DT, lean);
      physics.step(DT);
      each();
    }
  };
  return { physics, world, crate, collider, tilt, run };
}

test('the page tips smoothly, never too far, and comes back to exactly level', () => {
  const { tilt, world, run } = floor();
  let fastest = 0;
  const watch = () => {
    fastest = Math.max(fastest, Math.abs(tilt.angle - tilt.before) / DT);
    assert.ok(Math.abs(tilt.angle) <= FULL);
  };
  run(3, 1, watch);
  assert.equal(tilt.angle, FULL);
  assert.ok(world.gravity.x > 0 && world.gravity.y > -20, 'things fall to the right');
  run(3, 0, watch);
  assert.ok(fastest < 35 * (Math.PI / 180), `${fastest} radians per second`);
  assert.equal(tilt.angle, 0);
  assert.deepEqual([Math.abs(world.gravity.x), world.gravity.y], [0, -20]);
});

test('a crate that was asleep slides down a tipped page, and has its grip back after', () => {
  const { crate, collider, run } = floor();
  run(4, 0);
  assert.ok(crate.isSleeping());
  const rule = collider.frictionCombineRule();
  run(2, 1);
  assert.ok(crate.translation().x > 1, `${crate.translation().x}`);
  run(3, 0);
  near(collider.friction(), 0.6, 1e-6);
  assert.equal(collider.frictionCombineRule(), rule);
  const { x } = crate.translation();
  run(1, 0);
  near(crate.translation().x, x, 0.01);
});

test('where tipping is optional, nothing happens until it is on', () => {
  const { crate, tilt, run } = floor({ optional: true });
  run(1, 1);
  assert.equal(tilt.angle, 0);
  assert.ok(Math.abs(crate.translation().x) < 1e-3);
  tilt.isOn = true;
  run(1, 1);
  assert.ok(tilt.angle > 0);
  tilt.isOn = false;
  run(3, 1);
  assert.equal(tilt.angle, 0);
});

test('water on a tipped page lies level in the room, and none is lost', () => {
  const solids = [{ points: path([-5, -10], [15, -10], [15, 9], [10, 9], [10, -4], [0, -4], [0, 9], [-5, 9]) }];
  const weather = new Weather({ water: [{ x: 0, y: 0, w: 10 }], solids, bounds: { left: -5, right: 15, bottom: -8, top: 9 } });
  const [pool] = weather.pools;
  const { volume } = pool;
  const run = (seconds, angle) => {
    weather.lean(angle);
    for (let i = 0; i < seconds / DT; i++) weather.update(DT, []);
  };
  run(60, FULL);
  near((pool.surfaceAt(8) - pool.surfaceAt(2)) / 6, Math.tan(FULL), 0.03, 'slope');
  near(pool.slopeAt(5, -1), Math.tan(FULL), 0.03, 'slope that floating things feel');
  near(pool.volume, volume, 1e-6, 'volume');
  run(60, 0);
  near(pool.surfaceAt(8), pool.surfaceAt(2), 0.05, 'level again');
});

test('a rope hangs straight down in the room', () => {
  const points = Array.from({ length: 12 }, (_, i) => ({ x: 0, y: -i * 0.2 }));
  const chain = new Chain(points, { length: 2.2, density: 2, stiffness: 8e5 });
  const gravity = { x: 20 * Math.sin(FULL), y: -20 * Math.cos(FULL) };
  const tie = { x: 0, y: 0, vx: 0, vy: 0, gravity: { x: 0, y: 0 }, give: () => 0 };
  for (let i = 0; i < 30 / DT; i++) chain.step(DT, { ends: [tie, null], gravity, flow: () => ({ x: 0, y: 0, thickness: 0.02, lift: 0 }) });
  const { x, y } = chain.nodes.at(-1);
  near(Math.atan2(x, -y), FULL, 0.02);
});

test('wind keeps its way in the room', () => {
  const weather = new Weather({ winds: [{ x: -2, y: 0, w: 4, h: 12, vy: 9 }], bounds: { top: 20 } });
  const drift = (angle) => {
    weather.lean(angle);
    for (let i = 0; i < 5 / DT; i++) weather.update(DT, []);
    return weather.air.at(0, 6).x;
  };
  near(drift(0), 0, 0.2);
  assert.ok(drift(FULL) < -0.5, 'an updraft leans to the side that is up');
  near(drift(0), 0, 0.2);
});

/** The smallest run there can be, on a real level. */
function smallRun(more = {}) {
  const frames = 4;
  const still = (value = 0) => new Array(frames).fill(value);
  const { name, hint, ...level } = firstStroke;
  const pose = packPose({ state: 'ground', facing: 1 });
  const player = Object.fromEntries(PLAYER_TRACKS.map((track) => [track, still(track === 'pose' ? pose : 0)]));
  const { crates = [], boulders = [], seesaws = [] } = level;
  const movers = [...crates, ...boulders, ...seesaws].map(() => ({ x: still(), y: still(), angle: still() }));
  return { v: VERSION, level, share: 1, frames, ticks: frames, exit: 3, player, movers, bodies: [], lines: [], pours: [], events: [], ...more };
}

test('replays keep how the page was tipped, and older ones still play', async () => {
  const old = await decode(await encode(smallRun()));
  assert.equal('tilt' in old, false);
  const tilt = [0, 10, 25, Math.round(FULL / TILT)];
  assert.deepEqual([...(await decode(await encode(smallRun({ tilt })))).tilt], tilt);
  await assert.rejects(encode(smallRun({ tilt: [0, 0, 0, 5000] })).then(decode), /damaged/);
  for (const [spec, isFine] of [[true, true], [{ max: 12 }, true], [{ max: 80 }, false], ['much', false]]) {
    const run = smallRun();
    const read = encode({ ...run, level: { ...run.level, tilt: spec } }).then(decode);
    await (isFine ? read : assert.rejects(read, /damaged/));
  }
});
