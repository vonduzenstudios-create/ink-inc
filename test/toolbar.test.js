import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leftOut } from '../src/ink/mouseTools.js';

const levels = [
  { ink: { black: 9 }, brushes: ['pen'] },
  { ink: { black: 9, glue: 9 }, brushes: ['pen', 'marker'] },
  { ink: { black: 9, helium: 9 }, brushes: ['pen'] },
  { ink: { black: 9, helium: 9, glue: 9 }, brushes: ['pen', 'marker'] },
];

test('a level tells which tools it goes without, but not ones that are still to come', () => {
  assert.deepEqual(leftOut(levels, 0), []);
  assert.deepEqual(leftOut(levels, 1), []);
  assert.deepEqual(leftOut(levels, 2), ['marker', 'glue']);
  assert.deepEqual(leftOut(levels, 3), []);
});
