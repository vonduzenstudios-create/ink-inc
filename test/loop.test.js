import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Loop } from '../src/core/loop.js';

function setUp() {
  const seen = { steps: 0, real: 0, order: [] };
  const loop = new Loop({
    beginFrame: (realDt) => { seen.real += realDt; seen.order.push('begin'); },
    fixedUpdate: () => { seen.steps++; seen.order.push('step'); },
    render: () => {},
  });
  const run = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) loop.advance(1 / 60); };
  return { loop, seen, run };
}

test('time stops completely and goes on again, while real time is still counted', () => {
  const { loop, seen, run } = setUp();
  run(1);
  loop.targetTimeScale = 0;
  run(1);
  assert.equal(loop.timeScale, 0);
  const { steps } = seen;
  run(30);
  assert.equal(seen.steps, steps, 'nothing moves');
  assert.ok(Math.abs(seen.real - 32) < 1e-6);
  loop.targetTimeScale = 1;
  run(2);
  assert.equal(loop.timeScale, 1);
  assert.ok(seen.steps - steps > 100);
});

test('a frame begins before its steps', () => {
  const { loop, seen } = setUp();
  loop.advance(1 / 30);
  assert.deepEqual(seen.order, ['begin', 'step', 'step']);
});
