import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { emit, on, quietly } from '../src/core/events.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { StrokeArt } from '../src/ink/art.js';
import { dip } from '../src/ink/inks.js';
import { Reserves } from '../src/ink/reserves.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { worn } from '../src/looks/worn.js';
import { levels } from '../src/levels/index.js';
import { Player } from '../src/player/player.js';
import { decode, encode, packPose, unpackPose } from '../src/replay/format.js';
import { Ghost } from '../src/replay/ghost.js';
import { shareOf } from '../src/replay/inkBody.js';
import { Pace } from '../src/replay/pace.js';
import { Playback } from '../src/replay/playback.js';
import { Recorder } from '../src/replay/recorder.js';

const DT = 1 / 60;
const [data] = levels;

before(loadPhysics);

/** Run right, draw a line over the first gap, and cross it. */
function play() {
  const scene = new THREE.Scene();
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(data, { RAPIER, world, physics, scene });
  const input = { x: 1, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
  const player = new Player({ RAPIER, world, scene, spawn: data.spawn, input: { read: () => input } });
  const drawing = { strokes: [], axles: [], reserves: new Reserves(data.ink) };
  const game = { level, player, drawing, state: 'play' };
  const recorder = new Recorder(game);
  recorder.start(data);
  const seen = [];
  const step = (count) => {
    for (let i = 0; i < count; i++) {
      player.fixedUpdate(DT);
      for (const { bend } of drawing.strokes) bend?.update(DT);
      physics.step(DT);
      recorder.frame();
      player.render(1);
      const plank = drawing.strokes[0]?.body.translation();
      seen.push({ player: { ...player.position }, plank: plank && { x: plank.x, y: plank.y } });
    }
  };
  step(50);

  const ink = dip('black');
  const raw = Array.from({ length: 41 }, (_, i) => ({ x: 8.8 + i * 0.17, y: 0.2 }));
  drawing.reserves.spend(ink, 6.8);
  const line = { points: raw, ink, art: new StrokeArt(ink) };
  emit('line', line);
  const [kept, lost] = [2, 5].map((x) => ({ points: [{ x, y: 3 }, { x: x + 1, y: 3 }], ink: { ...ink, width: 0.5 } }));
  emit('paint', kept);
  emit('paint', lost);
  const part = Object.assign(makePart(physics, shapeStroke(raw), ink), { art: line.art });
  const { body, bend } = createBody(physics, [part]);
  drawing.strokes.push({ body, bend, parts: [part] });
  step(30);
  emit('paintGone', lost);
  step(60);
  recorder.markExit(drawing.reserves.share, 120);
  return { run: recorder.finish(), seen, share: drawing.reserves.share };
}

function show(run) {
  const view = { scene: new THREE.Scene(), snap() {}, follow() {} };
  const playback = new Playback({ run, view, loop: {}, visuals: { openPage() {}, reset() {} } });
  playback.open();
  return playback;
}

test('a run survives being saved, and stays small', async () => {
  const { run, share } = play();
  const bytes = await encode(run);
  assert.ok(bytes.length < 3000, `${bytes.length} bytes`);
  const back = await decode(bytes);
  assert.deepEqual(JSON.parse(JSON.stringify(plain(back))), JSON.parse(JSON.stringify(plain(run))));
  const spent = back.lines.reduce((sum, line) => sum + line.spent, 0) / 1000;
  assert.ok(Math.abs(1 - spent / data.ink.black - share) < 0.001);
  assert.ok(Object.keys(run.bodies[0].bends).length, 'the line bent');
});

test('playback shows the player and drawings where they were', async () => {
  const { run, seen } = play();
  const playback = show(await decode(await encode(run)));
  let compared = 0;
  for (let i = 0; i < 600 && !playback.ended; i++) {
    playback.render(DT);
    const { frame, stop } = playback.timeline.locate(playback.time);
    if (stop) continue;
    const { player } = seen[Math.round(frame)];
    const { position } = playback.ghost;
    const off = Math.hypot(position.x - player.x, position.y - player.y);
    assert.ok(off < 0.15, `frame ${frame.toFixed(1)}: ${off.toFixed(3)} m off`);
    compared++;
  }
  assert.ok(playback.ended && compared > 100);
  playback.dispose();
});

test('jumping to a time shows the same as playing up to it', async () => {
  const { run } = play();
  const played = show(run);
  for (let i = 0; i < 100; i++) played.render(DT);
  const jumped = show(run);
  jumped.seek(jumped.duration);
  jumped.render(0);
  jumped.seek(played.time);
  jumped.render(0);
  // Where exactly their head is depends on the steps before.
  const place = ({ ghost: { position: { x, y, turn } } }) => ({ x, y, turn });
  assert.deepEqual(place(jumped), place(played));
  assert.equal(jumped.inkUsed, played.inkUsed);
});

test('a replay tells which ink is inside a shape, also one from before there were several', async () => {
  const { run } = play();
  const [body] = run.bodies;
  const saved = async (fill) => {
    const parts = body.parts.map((part) => ({ ...part, fill }));
    return (await decode(await encode({ ...run, bodies: [{ ...body, parts }] }))).bodies[0].parts[0].fill;
  };
  assert.equal(await saved('helium'), 'helium');
  assert.equal(await saved(undefined), 'black');
});

test('a replay tells how full a shape is, also one from before ink spread evenly', async () => {
  const { run } = play();
  const [body] = run.bodies;
  const read = async (saved) => {
    const parts = body.parts.map((part) => ({ ...part, full: undefined, ...saved }));
    return (await decode(await encode({ ...run, bodies: [{ ...body, parts }] }))).bodies[0].parts[0];
  };
  const square = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }];
  assert.equal(shareOf(await read({ blots: [], full: 400 }), square), 0.4);
  assert.equal(shareOf(await read({ blots: [] }), square), 0);
  assert.equal(shareOf(await read({ blots: [0, 0, 1000] }), square), 1);
  const corner = shareOf(await read({ blots: [0, 0, 100] }), square);
  assert.ok(Math.abs(corner - Math.PI / 16) < 0.02, `a quarter of a circle covers ${corner}`);
  assert.equal(shareOf(await read({ blots: [], full: 3500, fill: 'helium' }), square), 3.5, 'an overfilled balloon');
  await assert.rejects(read({ blots: [], full: 10_001 }));
});

test('a run keeps the pace it had on the clock, also through drawing, plans and waits', async () => {
  const run = plain((await decode(await encode(play().run))));
  const { x } = run.player;
  assert.ok(x[40] !== x[41]);
  // Four frames of drawing, then a plan of 5 seconds, and it starts on frame 10.
  const pace = [10, 0, 41, 55, 42, 80, 43, 105, 50, 112, 51, 413];
  const kept = await decode(await encode({ ...run, clock: 413 + run.exit - 51, pace }));
  assert.deepEqual([...kept.pace], pace);
  const at = new Pace(kept);
  const frames = [0, 30, 42.5, 80, 105, 112, 300, 413, 420].map((step) => at.frameAt(step / 60));
  assert.deepEqual(frames.map((f) => Math.round(f * 10) / 10), [10, 40, 40.5, 42, 43, 50, 50, 51, 58]);
  assert.equal(at.finish, kept.clock / 60);
  assert.ok(Math.abs(at.frameAt(at.finish) - run.exit) < 0.01);
  for (const bad of [[5, 9, 5, 10], [5, 9, 6, 8], [-1, 0], [1e6, 0], [3], 'x']) {
    await assert.rejects(async () => decode(await encode({ ...run, pace: bad })));
  }
});

test('the recorder notes the pace only when the clock and the frames drift apart', () => {
  const at = { x: 0, y: 0 };
  const motor = { state: 'air', facing: 1, turn: 0, toOwn: (v) => v, toPage: (v) => v, body: { translation: () => ({ ...at }) }, events: [], breath: 1 };
  const game = {
    level: { movers: [] }, player: { motor, stepOffset: 0 }, state: 'play', hasBegun: false, clock: 0,
    drawing: { strokes: [], axles: [], reserves: new Reserves(data.ink) },
  };
  const recorder = new Recorder(game);
  recorder.start(data);
  const go = (count, ticks) => {
    for (let i = 0; i < count; i++) {
      at.x += 0.05;
      if (game.hasBegun) game.clock += ticks / 60;
      recorder.frame();
    }
  };
  go(20, 1);
  game.hasBegun = true;
  go(30, 1);
  go(3, 25);
  go(30, 1);
  recorder.markExit(1, Math.round(game.clock * 60));
  go(20, 1);
  const { pace, exit, clock } = recorder.finish();
  assert.deepEqual(pace, [20, 1, 50, 55, 51, 80, 52, 105]);
  assert.deepEqual([exit, clock], [82, 135]);
});

test('a run without a pace still arrives when it did', async () => {
  const { pace, ...run } = plain(await decode(await encode(play().run)));
  for (const clock of [run.exit + 200, run.exit, 10]) {
    const old = new Pace({ ...run, clock });
    assert.equal(old.finish, clock / 60);
    let last = 0;
    for (let t = 0; t < clock / 60 + 1; t += 0.05) {
      assert.ok(old.frameAt(t) >= last);
      last = old.frameAt(t);
    }
  }
  const { clock, ...oldest } = run;
  const guess = new Pace(oldest);
  assert.ok(Math.abs(guess.frameAt(guess.finish) - run.exit) < 0.01);
  assert.ok(guess.finish > run.exit / 60 - 1);
});

test('nothing hears what a ghost does', () => {
  let heard = 0;
  const stop = on('land', () => heard++);
  quietly(() => emit('land', {}));
  assert.throws(() => quietly(() => { throw new Error('x'); }));
  assert.equal(heard, 0);
  emit('land', {});
  assert.equal(heard, 1);
  stop();
});

test('a replay from before time counted has no clock', async () => {
  const { run } = play();
  assert.equal((await decode(await encode(run))).clock, 120);
  assert.equal((await decode(await encode({ ...run, clock: undefined }))).clock, undefined);
});

test('a replay tells when the player is crouched, and one from before that has nobody crouched', async () => {
  const { run } = play();
  const old = await decode(await encode(run));
  assert.ok(old.player.pose.every((pose) => pose < 64 && !unpackPose(pose).crouching));
  const pose = packPose({ state: 'ground', facing: 1, crouching: true });
  const player = { ...run.player, pose: run.player.pose.map(() => pose), climb: run.player.climb.map(() => 80) };
  const { ghost } = show(await decode(await encode({ ...run, player })));
  assert.ok(ghost.motor.crouching && ghost.motor.state === 'ground');
  assert.equal(ghost.motor.headroom, 0.8);
});

test('a replay tells how much breath the player has, and one from before that has all of it', async () => {
  const { run } = play();
  assert.equal(run.player.breath, undefined, 'it is left out if they never ran short');
  const old = show(await decode(await encode(run)));
  assert.equal(old.ghost.motor.breath, 1);
  const player = { ...run.player, breath: run.player.x.map(() => 40) };
  const { ghost } = show(await decode(await encode({ ...run, player })));
  assert.equal(ghost.motor.breath, 0.4);
  await assert.rejects(encode({ ...run, player: { ...player, breath: player.breath.map(() => 101) } }).then(decode));
});

test('a replay shows what the player wore, and one from before that shows the plain figure', async () => {
  const { run } = play();
  assert.equal('look' in (await decode(await encode(run))), false);
  show(run);
  assert.deepEqual(worn(), {});
  const look = { ink: 'gold', hat: 'crown', shoes: 'from a later version' };
  const back = await decode(await encode({ ...run, look }));
  assert.deepEqual(back.look, look);
  show(back);
  assert.deepEqual(worn(), { ink: 'gold', hat: 'crown' });
  const ghost = new Ghost({ run, scene: new THREE.Scene() });
  assert.deepEqual(ghost.figure.getLook(), {}, 'someone else on the page has a look of their own');
  show(run);
  assert.deepEqual(worn(), {});
  await assert.rejects(encode({ ...run, look: { hat: 7 } }).then(decode));
});

test('waiting around takes no space', () => {
  const { run } = play();
  assert.ok(run.frames <= run.ticks);
  assert.equal(run.player.x.length, run.frames);
  assert.equal(run.bodies[0].x.length, run.bodies[0].to - run.bodies[0].from);
});

test('what is brushed onto the page stays until it is gone', async () => {
  const run = await decode(await encode(play().run));
  const [kept, lost] = run.paints;
  assert.deepEqual([kept.points, kept.width, kept.until], [[200, 300, 300, 300], 50, run.frames]);
  assert.ok(lost.until > lost.at && lost.until < run.frames, `gone at ${lost.until}`);
});

test('damaged and hostile replays are refused', async () => {
  const { run } = play();
  const bytes = await encode(run);
  await assert.rejects(decode(new Uint8Array(0)));
  await assert.rejects(decode(bytes.slice(0, bytes.length >> 1)));
  await assert.rejects(decode(Uint8Array.from(bytes, (b, i) => (i ? b : 99))), /another version/);
  const broken = [
    { frames: 1e9 },
    { share: 2 },
    { level: { ...run.level, exit: undefined } },
    { level: { ...run.level, bounds: { left: 0, right: 1e6, bottom: 0, top: 1 } } },
    { lines: [{ ...run.lines[0], at: -1 }] },
    { lines: [{ ...run.lines[0], points: [0, 0, 1] }] },
    { player: { ...run.player, x: [1] } },
    { player: { ...run.player, pose: run.player.pose.map(() => 128) } },
    { pours: [{ at: 0, body: 5, part: 0, blots: [], ink: 'black', brush: 'pen', spent: 1 }] },
    { events: [[0, 99, 0, 0]] },
    { paints: [{ at: 5, until: 2, ink: 'glue', width: 50, points: [0, 0], spent: 1 }] },
    { cords: [{ from: 0, to: 3, ink: 'black', brush: 'fineTip', width: 7, x: [[1]], y: [[1]] }] },
  ];
  for (const change of broken) await assert.rejects(async () => decode(await encode({ ...run, ...change })), /damaged/, JSON.stringify(change).slice(0, 80));
});

/** Tracks are ordinary lists when recorded, and typed ones when read back. */
function plain(value) {
  if (ArrayBuffer.isView(value) || Array.isArray(value)) return Array.from(value, plain);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]).sort());
  return value;
}
