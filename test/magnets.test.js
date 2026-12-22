import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { checkRun } from '../server/check.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Terrain } from '../src/core/terrain.js';
import { penInk } from '../src/ink/inks.js';
import { Magnets } from '../src/ink/magnets.js';
import { halves, spotsOf } from '../src/ink/poles.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';

const DT = 1 / 60;
const PLAYER = 60 * 20; // newtons
const ink = penInk('magnet');
const line = (x, y, x2, y2) => [{ x, y }, { x: x2, y: y2 }];
const box = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const ceiling = { steel: true, points: box(-10, 3, 20, 1) };
const floor = { points: box(-20, -1, 40, 1) };

before(loadPhysics);

/** Magnets drawn along some lines, between solids and steel boxes that can move. */
function setUp({ solids = [], lines = [], crates = [], gravity = -20 }) {
  const physics = createPhysics({ gravity });
  const { RAPIER, world } = physics;
  const cuboid = (body, w, h) => world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2).setDensity(50).setFriction(0.9), body);
  for (const { points: [a, , c] } of solids) {
    cuboid(world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation((a.x + c.x) / 2, (a.y + c.y) / 2)), c.x - a.x, c.y - a.y);
  }
  const movers = crates.map(({ x, y, steel }) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y));
    cuboid(body, 1, 1);
    return { body, steel, outline: box(-0.5, -0.5, 1, 1) };
  });
  const strokes = lines.map((raw) => {
    const part = makePart(physics, shapeStroke(raw), ink);
    return { ...createBody(physics, [part]), parts: [part] };
  });
  const magnets = new Magnets({ physics, getStrokes: () => strokes, getMovers: () => movers, solids });
  const run = (seconds, load = 0) => {
    for (let i = 0; i < seconds / DT; i++) {
      magnets.update();
      if (load) strokes[0].body.applyImpulse({ x: 0, y: -load * DT }, true);
      physics.step(DT);
    }
  };
  return { strokes, movers, magnets, run, at: (i = 0) => strokes[i].body.translation() };
}

test('a line and a loop have a red and a blue half', () => {
  const [red, blue] = halves([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 4, y: 0 }]);
  assert.deepEqual([red.at(-1), blue[0]], [{ x: 2, y: 0 }, { x: 2, y: 0 }]);
  for (const closed of [false, true]) {
    const spots = spotsOf(box(0, 0, 2, 1), closed);
    assert.ok(Math.abs(spots.reduce((sum, { pole }) => sum + pole, 0)) < 1e-9, 'as much of one as of the other');
    assert.ok(Math.abs(spots.reduce((sum, { length }) => sum + length, 0) - (closed ? 6 : 5)) < 1e-9);
  }
});

test('opposite colours pull together, and the same colours push apart', () => {
  const lower = line(-0.5, 0, 0.5, 0);
  const pulled = setUp({ gravity: 0, lines: [lower, line(0.5, 0.6, -0.5, 0.6)] });
  pulled.run(3);
  assert.ok(pulled.at(1).y - pulled.at(0).y < 0.2, 'they stick together');
  const pushed = setUp({ gravity: 0, lines: [lower, line(-0.5, 0.6, 0.5, 0.6)] });
  pushed.run(1);
  assert.ok(pushed.at(1).y - pushed.at(0).y > 1.5);
  const { x, y } = pushed.at(0);
  assert.ok(Math.abs(x + pushed.at(1).x) < 1e-3 && Math.abs(y + pushed.at(1).y - 0.6) < 1e-3, 'both are pushed equally');
});

test('a magnet jumps to steel that is near, and stays on the floor when it is far', () => {
  for (const [gap, sticks] of [[0.8, true], [2.4, false]]) {
    const { run, at, strokes } = setUp({ solids: [ceiling, { points: box(-20, -2, 40, 1) }], lines: [line(-0.5, 2.9 - gap, 0.5, 2.9 - gap)] });
    run(4);
    assert.equal(at().y > 2.8, sticks, `${gap} m`);
    assert.ok(Math.hypot(strokes[0].body.linvel().x, strokes[0].body.linvel().y) < 0.02, 'at rest');
  }
});

test('a metre of magnet on steel holds the player, but not four of them', () => {
  for (const [load, holds] of [[PLAYER, true], [4 * PLAYER, false]]) {
    const { run, at } = setUp({ solids: [ceiling], lines: [line(-0.5, 2.9, 0.5, 2.9)] });
    run(1);
    run(3, load);
    assert.equal(at().y > 2.5, holds, `${load} N`);
  }
});

test('steel boxes are pulled too, and other boxes are not', () => {
  for (const steel of [true, false]) {
    const lifted = setUp({ gravity: 0, lines: [line(-0.5, 1.4, 0.5, 1.4)], crates: [{ x: 0, y: 0.5, steel }] });
    lifted.run(0.5);
    assert.equal(lifted.movers[0].body.translation().y > 0.505, steel);
  }
});

test('a magnet that rests can sleep, and wakes when what held it is gone', () => {
  const { run, strokes, at } = setUp({ gravity: 0, lines: [line(-0.5, 0, 0.5, 0), line(0.5, 0.19, -0.5, 0.19)] });
  run(6);
  strokes[1].body.setTranslation({ x: 0, y: 0.9 }, true);
  run(2);
  assert.ok(strokes[1].body.translation().y - at().y < 0.2, 'it is pulled back');
});

test('starting over lets go of everything', () => {
  const { strokes, movers, magnets, run } = setUp({ gravity: 0, lines: [line(-0.5, 1.6, 0.5, 1.6)], crates: [{ x: 0, y: 0.5, steel: true }] });
  run(DT);
  assert.ok(movers[0].body.userForce().y > 0);
  strokes.length = 0;
  magnets.reset();
  assert.equal(movers[0].body.userForce().y, 0);
});

test('every piece of a steel solid is steel', () => {
  const level = {
    solids: [{ points: box(0, 5, 10, 1), steel: true, superglue: true }],
    ink: { whiteout: 9 }, spawn: { x: 0, y: 0 }, bounds: { left: -5, right: 15, bottom: -5, top: 15 },
  };
  const terrain = new Terrain(level);
  terrain.erase([{ x: 5, y: 4 }, { x: 5, y: 7 }], 0.8);
  assert.equal(terrain.parts[0].pieces.length, 2);
  assert.equal(terrain.parts[0].steel, true);
});

test('the score server takes magnet ink where a level has it', () => {
  const level = { ink: { black: 5, magnet: 5 }, brushes: ['marker'], spawn: { x: 0, y: 0 }, exit: { x: 0.5, y: 0 } };
  const run = (changes) => ({
    lines: [{ at: 1, ink: 'magnet', brush: 'pen', points: [0, 0, 170, 0], spent: 1000, ...changes }],
    pours: [], paints: [], share: 0.9, frames: 3, ticks: 3, exit: 2, clock: 60, player: { x: [0, 0, 0], y: [80, 80, 80] },
  });
  assert.equal(checkRun(run({}), level).used, 1000);
  assert.throws(() => checkRun(run({ spent: 500 }), level), /takes/);
  assert.throws(() => checkRun(run({ ink: 'black' }), level), /ink/, 'the pen itself is not in this level');
  assert.throws(() => checkRun(run({}), { ...level, ink: { black: 10 } }), /ink/);
});
