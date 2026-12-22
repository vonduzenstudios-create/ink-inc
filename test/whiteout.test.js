import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { checkRun } from '../server/check.js';
import { on } from '../src/core/events.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { INKS } from '../src/ink/inks.js';
import { Reserves } from '../src/ink/reserves.js';
import { whiteout } from '../src/ink/whiteout.js';
import { Player } from '../src/player/player.js';
import { decode, encode } from '../src/replay/format.js';
import { Playback } from '../src/replay/playback.js';
import { Recorder } from '../src/replay/recorder.js';

const DT = 1 / 60;
const data = {
  id: 'test',
  spawn: { x: 0, y: 1 },
  exit: { x: 0.5, y: 0 },
  bounds: { left: -10, right: 20, bottom: -4, top: 12 },
  ink: { black: 5, whiteout: 5 },
  solids: [{ points: [{ x: -12, y: -6 }, { x: 22, y: -6 }, { x: 22, y: 0 }, { x: -12, y: 0 }], color: 0 }],
};

before(loadPhysics);

function setUp() {
  const scene = new THREE.Scene();
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(data, { RAPIER, world, physics, scene });
  const reserves = new Reserves(data.ink);
  const drawing = { strokes: [], axles: [], reserves, bits: { spray() {} } };
  const tool = whiteout(() => level.ground)({ ink: { ...INKS.whiteout, id: 'whiteout' }, reserves, scene, physics, drawing });
  const brush = (...points) => {
    if (!tool.press(points[0])) return false;
    points.slice(1).forEach((p) => tool.move(p));
    tool.hold(DT);
    tool.release();
    return true;
  };
  return { scene, physics, level, reserves, drawing, brush };
}

const outlines = ({ solids }) => solids.map(({ points }) => points);

test('fluid is only used for ground that is erased', () => {
  const { reserves, brush, level } = setUp();
  const painted = [];
  const stop = on('paint', (paint) => painted.push(paint));
  brush({ x: 5, y: 3 }, { x: 9, y: 3 });
  brush({ x: 0, y: -0.4 }); // permanent, because the player starts there
  assert.deepEqual([reserves.left.whiteout, painted.length, level.solids.length], [5, 0, 1]);
  brush({ x: 5, y: -2 }, { x: 7, y: -2 });
  const size = 2 * 0.8 + Math.PI * 0.16;
  assert.ok(Math.abs(5 - reserves.left.whiteout - size) < 0.02, `${reserves.left.whiteout}`);
  brush({ x: 5, y: -2 }, { x: 7, y: -2 });
  assert.equal(painted.length, 1, 'nothing is left there to erase');
  stop();
});

test('a stroke ends where the bottle runs out', () => {
  const { reserves, brush, level } = setUp();
  brush({ x: 4, y: -2 }, { x: 18, y: -2 });
  assert.ok(reserves.left.whiteout < 0.02);
  assert.ok(!level.ground.holds({ x: 8, y: -2 }) && level.ground.holds({ x: 12, y: -2 }));
  assert.equal(brush({ x: 15, y: -2 }), false);
});

test('a replay erases the same ground, and the score server checks what it took', async () => {
  const { scene, physics, level, reserves, drawing, brush } = setUp();
  const { RAPIER, world } = physics;
  const input = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
  const player = new Player({ RAPIER, world, scene, spawn: data.spawn, input: { read: () => input } });
  const recorder = new Recorder({ level, player, drawing, state: 'play' });
  recorder.start(data);
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      player.fixedUpdate(DT);
      physics.step(DT);
      level.ground.settle();
      recorder.frame();
    }
  };
  step(20);
  brush({ x: 5, y: 0.2 }, { x: 5, y: -1.6 }, { x: 7.4, y: -1.6 }, { x: 7.4, y: 0.2 });
  assert.equal(level.movers.length, 1, 'a block came loose');
  step(60);
  recorder.markExit(reserves.share, 75);
  step(5);
  const run = await decode(await encode(recorder.finish()));
  checkRun(run, data);
  const [paint] = run.paints;
  const cheap = { ...run, share: 0.9, paints: [{ ...paint, spent: paint.spent / 2 | 0 }] };
  cheap.share = 1 - cheap.paints[0].spent / 10000;
  assert.throws(() => checkRun(cheap, data), /a hole that takes/);

  const view = { scene: new THREE.Scene(), snap() {}, follow() {} };
  const playback = new Playback({ run, view, loop: {}, visuals: { openPage() {}, reset() {} } });
  playback.open();
  const showAt = (time) => {
    playback.seek(time);
    playback.render(0);
  };
  showAt(playback.duration);
  assert.deepEqual(outlines(playback.level), outlines(level));
  const { position } = playback.level.movers[0].art;
  const block = level.movers[0].body.translation();
  assert.ok(Math.hypot(position.x - block.x, position.y - block.y) < 0.02);
  showAt(0.05);
  assert.deepEqual(outlines(playback.level), [data.solids[0].points]);
  assert.equal(playback.level.movers.length, 0);
  playback.dispose();
});
