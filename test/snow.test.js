import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Fire } from '../src/fire/fire.js';
import { Reserves } from '../src/ink/reserves.js';
import { box } from '../src/levels/shapes.js';
import { snowyDays } from '../src/levels/snowyDays.js';
import { Player } from '../src/player/player.js';
import { decode, encode } from '../src/replay/format.js';
import { Playback } from '../src/replay/playback.js';
import { Recorder } from '../src/replay/recorder.js';

const DT = 1 / 60;
const page = {
  id: 'test', spawn: { x: -8, y: 0.85 }, exit: { x: -5, y: 0 }, ink: { black: 1 }, bounds: { left: -10, right: 40, bottom: -2, top: 12 },
  solids: [{ color: 0, points: box(-10, -2, 60, 0) }], balls: [{ x: 0, y: 0.5, r: 0.5, kind: 'snow', most: 1 }],
};

before(loadPhysics);

function build(data = {}) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const scene = new THREE.Scene();
  const level = buildLevel({ ...page, ...data }, { RAPIER, world, physics, scene });
  const step = (n, each = () => {}) => {
    for (let i = 0; i < n; i++) {
      physics.step(DT);
      level.ground.settle();
      for (const ball of level.snowballs) ball.roll(DT);
      each();
    }
  };
  return { physics, scene, level, step, ball: level.snowballs[0] };
}

const rolling = ({ body }, speed = 8) => {
  body.setLinvel({ x: speed, y: 0 }, true);
  body.setAngvel(-speed / 0.5, true);
};

test('a snowball grows and gets heavier as it rolls over snow, but not for ever, and starts small again', () => {
  const { physics, level, step, ball } = build();
  step(60);
  assert.equal(ball.r, 0.5, 'it lies still');
  const before = ball.body.mass();
  rolling(ball);
  step(60);
  assert.ok(ball.r > 0.6 && ball.r <= 1, `radius ${ball.r}`);
  step(1);
  assert.ok(ball.body.mass() > before * 1.3, `${ball.body.mass()} kg`);
  for (let i = 0; i < 6; i++) {
    ball.body.setTranslation({ x: 0, y: ball.r }, true);
    rolling(ball);
    step(60);
  }
  assert.equal(ball.r, 1);
  level.reset();
  assert.equal(ball.r, 0.5);
  physics.dispose();
});

test('a snowball picks up nothing on ice or under a roof', () => {
  for (const [what, solids] of [
    ['ice', [{ color: 0, ice: true, points: box(-10, -2, 60, 0) }]],
    ['roof', [...page.solids, { color: 0, points: box(-10, 5, 60, 6) }]],
  ]) {
    const { physics, step, ball } = build({ solids });
    rolling(ball);
    step(60);
    assert.ok(ball.body.translation().x > 2, what);
    assert.equal(ball.r, 0.5, what);
    physics.dispose();
  }
});

test('a snowball puts out a fire and melts in it, but one that is nearly gone does not', () => {
  const inFire = (r) => {
    const { physics, level, ball } = build({ balls: [{ x: 0, y: r, r, kind: 'snow' }], fires: [{ x: 0, y: 0, w: 1.5 }] });
    const drawing = { strokes: [], cords: { list: [] }, glue: { patches: [] }, eraseAlong() {} };
    const fire = new Fire({ fires: [{ x: 0, y: 0, w: 1.5 }] }, { drawing, movers: level.movers, snowballs: level.snowballs, getWeather: () => null, burnUp() {} });
    for (let i = 0; i < 120; i++) fire.update(DT, true);
    physics.dispose();
    return { out: fire.hearths[0].out, r: ball.r };
  };
  const big = inFire(1);
  assert.ok(big.out && big.r < 0.95 && big.r > 0.3, `radius ${big.r}`);
  assert.equal(inFire(0.3).out, false);
});

test('things slide on over ice', () => {
  const slide = (ice) => {
    const { physics, level, step } = build({ balls: [], solids: [{ ...page.solids[0], ice }], crates: [{ x: 0, y: 0.5, size: 1, color: 0 }] });
    step(20);
    const [crate] = level.movers;
    crate.body.setLinvel({ x: 6, y: 0 }, true);
    step(90);
    const way = crate.body.translation().x;
    physics.dispose();
    return way;
  };
  assert.ok(slide(true) > 7);
  assert.ok(slide(false) < 5);
});

test('a replay shows how large a snowball was', async () => {
  const { physics, scene, level, step, ball } = build();
  const { RAPIER, world } = physics;
  const idle = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
  const player = new Player({ RAPIER, world, scene, spawn: page.spawn, input: { read: () => idle } });
  const reserves = new Reserves(page.ink);
  const recorder = new Recorder({ level, player, drawing: { strokes: [], axles: [], reserves }, state: 'play' });
  recorder.start({ ...page });
  step(20, () => recorder.frame());
  rolling(ball);
  step(60, () => recorder.frame());
  recorder.markExit(reserves.share, 80);
  const run = await decode(await encode(recorder.finish()));
  const { r } = run.movers[0];
  assert.equal(r[0], 50);
  assert.ok(Math.abs(r.at(-1) - ball.r * 100) <= 2 && r.at(-1) > 60, `${r.at(-1)} cm`);

  const view = { scene: new THREE.Scene(), snap() {}, follow() {} };
  const playback = new Playback({ run, view, loop: {}, visuals: { openPage() {}, reset() {} } });
  playback.open();
  playback.seek(run.frames / 60 - 0.05);
  playback.render(0);
  assert.ok(playback.level.snowballs[0].r > 0.6, `shown ${playback.level.snowballs[0].r}`);
  run.movers[0].r[3] = -5;
  await assert.rejects(encode(run).then(decode));
  physics.dispose();
});

test('the Snow day pages are dressed for winter', () => {
  assert.equal(snowyDays.levels.length, 10);
  for (const { name, holiday } of snowyDays.levels) assert.ok(holiday, name);
});
