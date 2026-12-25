import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { levels } from '../src/levels/index.js';
import { checkLevel } from '../src/replay/format.js';

before(loadPhysics);

const ground = { color: 0, points: [{ x: -20, y: -8 }, { x: 20, y: -8 }, { x: 20, y: 0 }, { x: -20, y: 0 }] };
const plain = { id: 'locks', spawn: { x: 0, y: 1 }, exit: { x: 18, y: 0 }, ink: { black: 1 }, bounds: { left: -20, right: 20, bottom: -8, top: 20 }, solids: [ground] };
const weigher = (kilograms) => ({ x: 0, y: 0.8, w: 1, h: 1, density: kilograms, color: 0 });

function play(extra) {
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel({ ...plain, ...extra }, { RAPIER, world, physics, scene: new THREE.Scene() });
  const place = { x: -10, y: 0.8 };
  const motor = { body: { translation: () => place }, state: 'air', ground: null };
  const run = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      level.locks.fixedUpdate(1 / 60, motor);
      physics.step(1 / 60);
    }
  };
  return { level, run, place, gate: level.locks.gates[0], end: () => physics.dispose() };
}

const gates = [{ x: 8, y: 0, h: 3, lock: 'red' }];

test('a scale opens its gate for enough weight, and no less', () => {
  for (const [kilograms, isOpen] of [[90, false], [110, true]]) {
    const { run, gate, end } = play({ gates, blocks: [weigher(kilograms)], scales: [{ x: 0, y: 0, needs: 100, lock: 'red' }] });
    run(4);
    assert.equal(gate.isOpen, isOpen, `${kilograms} kg`);
    end();
  }
});

test('a scale goes on weighing what lies still on it, and its gate closes once that is gone', () => {
  const { level, run, gate, end } = play({ gates, blocks: [weigher(110)], scales: [{ x: 0, y: 0, needs: 100, lock: 'red' }] });
  run(20);
  assert.ok(gate.isOpen);
  level.movers[0].body.setTranslation({ x: -6, y: 0.5 }, true);
  run(4);
  assert.equal(gate.sunk, 0);
  end();
});

test('scales of one color only open the gate together', () => {
  const { run, gate, end } = play({ gates, blocks: [weigher(110)], scales: [{ x: 0, y: 0, needs: 100, lock: 'red' }, { x: 4, y: 0, needs: 10, lock: 'red' }] });
  run(4);
  assert.ok(!gate.isOpen);
  end();
});

test('a key opens the gates of its color when the player comes to them, until the level starts over', () => {
  const { level, run, place, gate, end } = play({ gates: [...gates, { x: 14, y: 0, h: 3, lock: 'blue' }], keys: [{ x: -5, y: 1, lock: 'red' }] });
  place.x = 7;
  run(2);
  assert.ok(!gate.isOpen, 'without the key');
  place.x = -5;
  run(1);
  assert.ok(!gate.isOpen, 'from afar');
  place.x = 7;
  run(2);
  assert.ok(gate.isOpen);
  place.x = 13;
  run(2);
  assert.ok(!level.locks.gates[1].isOpen, 'another color');
  level.reset();
  run(1);
  assert.equal(gate.sunk, 0);
  end();
});

test('a gate does not close on what stands in it', () => {
  const { level, run, gate, end } = play({ gates, blocks: [weigher(110), { x: 5, y: 0.5, w: 1, h: 1, density: 20, color: 0 }], scales: [{ x: 0, y: 0, needs: 100, lock: 'red' }] });
  run(3);
  level.movers[1].body.setTranslation({ x: 8, y: 0.5 }, true);
  level.movers[0].body.setTranslation({ x: -6, y: 0.5 }, true);
  run(3);
  assert.ok(gate.isOpen);
  level.movers[1].body.setTranslation({ x: 5, y: 0.5 }, true);
  run(3);
  assert.equal(gate.sunk, 0);
  end();
});

test('every gate has something that opens it, and every key and scale has a gate, a machine or a balloon', () => {
  for (const { name, gates: all = [], belts = [], trains = [], keys = [], scales = [], fires = [], ...level } of levels) {
    const locks = new Set([...all, ...belts, ...trains, ...(level.blocks ?? []).filter(({ parade }) => parade)].filter(({ lock }) => lock).map(({ lock }) => lock));
    // Lanterns open gates while they burn, and what can be smashed once it has burst.
    const others = [...fires.filter(({ lamp }) => lamp), ...['balls', 'blocks', 'crates', 'boulders', 'apples'].flatMap((kind) => level[kind] ?? []).filter(({ smash }) => smash)];
    const openers = new Set([...keys, ...scales, ...others.filter(({ lock }) => lock)].map(({ lock }) => lock));
    assert.deepEqual([...locks].sort(), [...openers].sort(), name);
  }
});

test('replays accept levels with gates, and refuse unknown locks', () => {
  assert.ok(checkLevel({ ...plain, gates }));
  assert.throws(() => checkLevel({ ...plain, gates: [{ ...gates[0], lock: 'pink' }] }));
});
