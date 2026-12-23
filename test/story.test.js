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
