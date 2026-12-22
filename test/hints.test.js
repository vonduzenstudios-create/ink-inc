import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levels } from '../src/levels/index.js';

test('a level has one hint, or a first and a second one for whoever is stuck', () => {
  for (const { name, hint } of levels) {
    const hints = [hint].flat();
    assert.ok(hints.length === 1 || hints.length === 2, name);
    for (const text of hints) assert.ok(typeof text === 'string' && text.length > 0, name);
  }
});
