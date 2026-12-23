import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BRUSHES, INKS } from '../src/ink/inks.js';
import { chapters, levels } from '../src/levels/index.js';
import { playground } from '../src/levels/playground.js';
import { decode } from '../src/replay/format.js';
import { Timeline } from '../src/replay/timeline.js';
import { bytesOf, firstLevels, LESSONS } from '../src/unlocks/lessons.js';
import { Pace, readingTime } from '../src/unlocks/pace.js';
import { Seen } from '../src/unlocks/seen.js';

test('every tool that a level brings has a lesson, in the first level with it', () => {
  const taught = LESSONS.filter(({ tool }) => tool).map(({ id }) => id);
  const used = new Set(levels.flatMap(({ ink, brushes = [] }) => [...Object.keys(ink), ...brushes]));
  for (const id of ['black', 'pen']) used.delete(id); // there from the start
  for (const id of used) assert.ok(taught.includes(id), id);
  for (const id of taught) assert.ok(id in INKS || id in BRUSHES, id);
  const first = firstLevels(levels);
  assert.equal(first.glue, 'craft-time');
  assert.equal(first.marker, chapters.find(({ name }) => name === 'Marker').levels[0].id);
  assert.deepEqual(firstLevels([{ id: 'plain', ink: { black: 9 } }]), {});
});

for (const lesson of LESSONS) {
  test(`${lesson.name}: the demonstration can be shown, and has a moment for each step`, async () => {
    const run = await decode(bytesOf(lesson));
    const { duration } = new Timeline(run);
    const { at } = lesson.demo;
    assert.equal(at.length, lesson.steps.length);
    assert.ok(at.every((time, i) => time > (at[i - 1] ?? 0) && time < duration));
    assert.ok(lesson.isIn(run.level), 'its page has what it explains');
    assert.ok(lesson.isIn(playground), 'it can be tried in the playground');
  });
}

test('a step waits until the text before it could be read, and the end starts over', () => {
  const steps = ['one two three four', 'five six'];
  const pace = new Pace([0.3, 1], steps, 2);
  assert.equal(pace.update(0.5, 0.5).wait, false);
  assert.equal(pace.update(1, 0.5).wait, true);
  assert.equal(pace.step, 0);
  assert.equal(pace.update(1, readingTime(steps[0])).wait, false);
  assert.equal(pace.step, 1);
  assert.equal(pace.update(2, 1).seek, undefined);
  assert.equal(pace.update(2, 5).seek, 0);
  assert.equal(pace.step, 0);
  assert.equal(pace.go(9), 1);
});

test('what was explained is remembered, also with a broken storage', () => {
  const saved = new Map();
  const storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  new Seen(storage).add('glue');
  assert.ok(new Seen(storage).has('glue') && !new Seen(storage).has('marker'));
  saved.forEach((_, k) => saved.set(k, '{"no":'));
  assert.ok(!new Seen(storage).has('glue'));
  const none = new Seen(null);
  none.add('glue');
  assert.ok(none.has('glue'));
});
