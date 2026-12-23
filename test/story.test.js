import assert from 'node:assert/strict';
import test from 'node:test';
import { between, cameraWork } from '../src/story/shots.js';

const A = { eye: [0, 0, 0], at: [0, 0, -1], fov: 40 };
const B = { eye: [10, 0, 0], at: [10, 0, -1], fov: 60 };

test('the camera arrives at each shot when the list says so', () => {
  const work = cameraWork([[0, A], [1, A], [3, B]]);
  assert.deepEqual(work(0.5).eye, A.eye);
  assert.equal(work(2).eye[0], 5);
  assert.equal(work(2).fov, 50);
  assert.deepEqual(work(9), B);
});

test('a cut jumps, and calm scenes only cut', () => {
  const cut = cameraWork([[0, A], [2, B, 'cut']]);
  assert.equal(cut(1.99), A);
  assert.equal(cut(2), B);
  const calm = cameraWork([[0, A], [2, B]], { calm: true });
  assert.deepEqual([0.9, 1.1].map((t) => calm(t).eye[0]), [0, 10]);
});

test('between is 0 before, 1 after and even in the middle', () => {
  assert.deepEqual([0, 1, 1.5, 2, 3].map((t) => between(t, 1, 2)), [0, 0, 0.5, 1, 1]);
});

test('every sound of the opening exists', async () => {
  const { readFileSync } = await import('node:fs');
  const { SOUNDS } = await import('../src/sound/sounds.js');
  const text = ['opening', 'menu', 'theater'].map((name) => readFileSync(new URL(`../src/story/${name}.js`, import.meta.url), 'utf8')).join('');
  const names = [...text.matchAll(/(?:sound|name): '(\w+)'/g)].map(([, name]) => name);
  assert.ok(names.length > 8);
  for (const name of names) assert.ok(name in SOUNDS, name);
});

test('the level takes over with its player where the scene had the doodle', async () => {
  const { lookFrom } = await import('../src/story/landing.js');
  let look;
  const view = {
    usualHeight: 13,
    stage: { getBoundingClientRect: () => ({ top: 100, height: 600 }) },
    look: (place) => (look = place),
  };
  lookFrom({ view, player: { feet: { x: 2, y: 0 } } }, { high: 3.5, x: 0.4, y: -0.8 });
  const metre = (13 * look.zoom) / 600; // for one pixel of the game
  assert.ok(Math.abs(metre - 3.5 / 700) < 1e-9);
  // The feet, in pixels from the middle of the window. The middle of the game is 50 pixels lower.
  assert.ok(Math.abs((2 - look.x) / metre - 0.4 / metre) < 1e-6);
  assert.ok(Math.abs((0 - look.y) / metre - 50 - -0.8 / metre) < 1e-6);
});

test('where the player left off is kept next to the best scores', async () => {
  const { Progress } = await import('../src/game/progress.js');
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const progress = new Progress(storage);
  assert.equal(progress.place, null);
  progress.record('one', 900);
  progress.place = 'two';
  const later = new Progress(storage);
  assert.deepEqual([later.place, later.best('one')], ['two', 900]);
});
