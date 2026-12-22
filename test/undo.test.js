import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { emit } from '../src/core/events.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { StrokeArt } from '../src/ink/art.js';
import { dip } from '../src/ink/inks.js';
import { Reserves } from '../src/ink/reserves.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { levels } from '../src/levels/index.js';
import { Player } from '../src/player/player.js';
import { decode, encode } from '../src/replay/format.js';
import { Recorder } from '../src/replay/recorder.js';

const DT = 1 / 60;
const [data] = levels;

before(loadPhysics);

function setUp() {
  const scene = new THREE.Scene();
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(data, { RAPIER, world, physics, scene });
  const input = { x: 0, up: false, down: false, jumpHeld: false, jumpPressed: false, upPressed: false };
  const player = new Player({ RAPIER, world, scene, spawn: data.spawn, input: { read: () => input } });
  const drawing = { strokes: [], axles: [], reserves: new Reserves(data.ink) };
  const recorder = new Recorder({ level, player, drawing, state: 'play' });
  recorder.start(data);
  const step = (count, x = 0) => {
    input.x = x;
    for (let i = 0; i < count; i++) {
      player.fixedUpdate(DT);
      for (const { bend } of drawing.strokes) bend?.update(DT);
      physics.step(DT);
      recorder.frame();
    }
  };
  const draw = (x) => {
    const ink = dip('black');
    const raw = Array.from({ length: 21 }, (_, i) => ({ x: x + i * 0.1, y: 3 }));
    drawing.reserves.spend(ink, 2);
    const art = new StrokeArt(ink);
    emit('line', { points: raw, ink, art });
    const part = Object.assign(makePart(physics, shapeStroke(raw), ink), { art });
    drawing.strokes.push({ ...createBody(physics, [part]), parts: [part] });
  };
  return { physics, level, player, drawing, recorder, step, draw };
}

test('the player goes back to where they were and moves on from there', () => {
  const { player, step } = setUp();
  step(30, 1);
  const { x, y } = player.body.translation();
  const speed = player.body.linvel().x;
  const putBack = player.save();
  step(40, 1);
  const later = player.body.translation().x;
  assert.ok(later > x + 1);
  putBack((body) => body);
  const now = player.body.translation();
  assert.ok(Math.hypot(now.x - x, now.y - y) < 1e-4);
  assert.ok(Math.abs(player.body.linvel().x - speed) < 1e-4);
  step(40, 1);
  assert.ok(Math.abs(player.body.translation().x - later) < 0.02, 'the same run gives the same place');
});

test('a body that was pushed away comes back with its old speed', () => {
  const { RAPIER, world, ...physics } = createPhysics();
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(1, 5).setLinvel(2, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5), body);
  const putBack = physics.save(body);
  for (let i = 0; i < 30; i++) physics.step(DT);
  assert.ok(body.translation().y < 4.5);
  putBack();
  assert.deepEqual([body.translation().x, body.translation().y, body.linvel().x, body.linvel().y], [1, 5, 2, 0]);
});

test('an undone line is not in the replay and costs no ink', async () => {
  const { drawing, recorder, step, draw } = setUp();
  step(20, 1);
  draw(2);
  step(20, 1);
  const putBack = recorder.save();
  const left = { ...drawing.reserves.left };
  draw(5);
  step(40, 1);
  drawing.strokes.pop();
  drawing.reserves.left = left;
  putBack();
  step(10, 1);
  draw(8);
  step(20, 1);
  recorder.markExit(drawing.reserves.share, 70);
  const run = await decode(await encode(recorder.finish()));
  assert.equal(run.frames, 70, 'the undone part is cut out');
  assert.deepEqual(run.lines.map(({ points }) => points[0]), [200, 800]);
  assert.equal(run.bodies.length, 2);
  const spent = run.lines.reduce((sum, line) => sum + line.spent, 0) / 1000;
  assert.ok(Math.abs(spent - (data.ink.black - drawing.reserves.left.black)) < 0.002, `${spent}`);
  for (const track of Object.values(run.player)) assert.equal(track.length, 70);
});
