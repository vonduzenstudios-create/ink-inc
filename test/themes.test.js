import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { page } from '../src/art/page.js';
import { lookOf } from '../src/art/themes/index.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { buildLevel } from '../src/core/level.js';
import { chapters } from '../src/levels/index.js';
import { firstStroke } from '../src/levels/firstStroke.js';
import { barOf, notesOf, roundOf } from '../src/sound/music.js';
import { SOUNDS } from '../src/sound/sounds.js';
import { boardOf } from '../src/scores/rules.js';

before(loadPhysics);

const THEMES = ['christmas', 'easter', 'halloween', 'ocean', 'space', 'thanksgiving'];

test('every theme can dress a level, and changes nothing else', () => {
  const count = (data) => {
    const physics = createPhysics();
    const { RAPIER, world } = physics;
    const level = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
    level.look?.render(1 / 60, data.spawn);
    const counts = [world.bodies.len(), world.colliders.len()];
    level.dispose();
    physics.dispose();
    return counts;
  };
  for (const name of THEMES) {
    const dressed = { ...firstStroke, theme: { name } };
    assert.ok(lookOf(dressed), name);
    assert.equal(boardOf(dressed), boardOf(firstStroke), name);
    assert.deepEqual(count(dressed), count(firstStroke), name);
  }
});

test('a level can change what its theme looks like, and one without a theme has none', () => {
  assert.equal(lookOf({}), null);
  assert.equal(lookOf({ theme: { name: 'no such thing' } }), null);
  const { sky, water } = lookOf({ theme: { name: 'halloween', sky: { amount: 0.2 }, water: 0x112233 } });
  assert.equal(sky.amount, 0.2);
  assert.ok(sky.low > 0);
  assert.equal(water, 0x112233);
  assert.equal(lookOf({ holiday: { night: 0.7 } }).sky.amount, 0.7);
});

test('water has its own colour unless a theme dyes it', () => assert.equal(page.water.dyed.value, 0));

test('every costume in a level is one that its theme has', () => {
  for (const { levels } of chapters) for (const data of levels) {
    for (const spec of ['crates', 'blocks', 'balls', 'boulders', 'apples'].flatMap((kind) => data[kind] ?? [])) {
      if (spec.costume) assert.ok(lookOf(data)?.has(spec.costume), `${data.name}: ${spec.costume}`);
    }
  }
});

test('the songs of the themes only use notes and sounds that there are', () => {
  for (const name of THEMES) {
    const { music } = lookOf({ theme: { name } });
    if (!music) continue;
    assert.ok(barOf(music) > 0.5, name);
    const notes = Array.from({ length: roundOf(music) }, (_, n) => notesOf(n, music)).flat();
    assert.ok(notes.length > 0 && notes.every(({ name: sound, note, gain }) => sound in SOUNDS && Number.isFinite(note) && gain > 0 && gain < 1), name);
  }
});
