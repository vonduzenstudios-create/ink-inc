import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MouseTools, toolsOf } from '../src/ink/mouseTools.js';
import { levels } from '../src/levels/index.js';
import { playground } from '../src/levels/playground.js';

function storage(text = null) {
  return { getItem: () => text, setItem: (key, value) => { text = value; } };
}
const plain = toolsOf({ black: 20 });
const all = toolsOf(playground.ink);

test('the tools that every level has keep their numbers', () => {
  assert.deepEqual(plain, ['black', 'pencil', 'eraser', 'bucket']);
  assert.deepEqual(all.slice(0, 4), plain);
  for (const { ink } of levels) assert.deepEqual(toolsOf(ink).slice(0, 4), plain);
});

test('the pen starts on the left button and the eraser on the right one', () => {
  assert.deepEqual(new MouseTools(plain, storage()).held, { left: 'black', right: 'eraser' });
  assert.equal(new MouseTools(plain, storage()).isChosen, false);
});

test('any tool can go on either button, and is still there in the next level and visit', () => {
  const kept = storage();
  const mouse = new MouseTools(plain, kept);
  mouse.pick('bucket', 'right');
  assert.deepEqual(mouse.held, { left: 'black', right: 'bucket' });
  assert.deepEqual(new MouseTools(plain, kept).held, { left: 'black', right: 'bucket' });
});

test('picking what the other button holds swaps them', () => {
  const mouse = new MouseTools(plain, storage());
  mouse.pick('eraser', 'left');
  assert.deepEqual(mouse.held, { left: 'eraser', right: 'black' });
  mouse.pick('black', 'left');
  assert.deepEqual(mouse.held, { left: 'black', right: 'eraser' });
});

test('a level without a chosen tool gives a usual one, and the choice comes back later', () => {
  const kept = storage();
  new MouseTools(all, kept).pick('glue', 'right');
  const mouse = new MouseTools(plain, kept);
  assert.deepEqual(mouse.held, { left: 'black', right: 'eraser' });
  mouse.pick('glue', 'left');
  mouse.pick('bucket', 'left');
  assert.deepEqual(mouse.held, { left: 'bucket', right: 'eraser' });
  assert.deepEqual(new MouseTools(all, kept).held, { left: 'bucket', right: 'glue' });
});

test('the buttons never hold the same tool, whatever was stored', () => {
  const both = (left, right) => new MouseTools(plain, storage(JSON.stringify({ left, right }))).held;
  assert.deepEqual(both('glue', 'black'), { left: 'bucket', right: 'black' });
  assert.deepEqual(both('eraser', 'eraser'), { left: 'black', right: 'eraser' });
  for (const text of ['nonsense', 'null', '{"left":5}']) {
    assert.deepEqual(new MouseTools(plain, storage(text)).held, { left: 'black', right: 'eraser' });
  }
});

test('plan mode lasts while the left button holds the pencil or eraser, and then gives both tools back', () => {
  const kept = storage();
  const mouse = new MouseTools(plain, kept);
  mouse.pick('bucket', 'right');
  assert.equal(mouse.isPlanning, false);
  mouse.pick('pencil', 'left');
  mouse.pick('eraser', 'left');
  assert.equal(mouse.isPlanning, true);
  mouse.stopPlanning();
  assert.deepEqual(mouse.held, { left: 'black', right: 'bucket' });
});

test('no level or visit starts in plan mode', () => {
  const kept = storage();
  const mouse = new MouseTools(plain, kept);
  mouse.pick('eraser', 'left');
  assert.deepEqual(mouse.held, { left: 'eraser', right: 'black' });
  assert.deepEqual(new MouseTools(plain, kept).held, { left: 'black', right: 'eraser' });
  mouse.pick('bucket', 'right');
  assert.deepEqual(new MouseTools(plain, kept).held, { left: 'black', right: 'bucket' });
});

test('a pick for the right button never starts plan mode', () => {
  const mouse = new MouseTools(plain, storage());
  mouse.pick('black', 'right');
  assert.deepEqual(mouse.held, { left: 'bucket', right: 'black' });
  mouse.pick('pencil', 'right');
  assert.equal(mouse.isPlanning, false);
});
