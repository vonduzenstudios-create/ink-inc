import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPen, keyOf, MouseTools, toolsOf } from '../src/ink/mouseTools.js';
import { levels } from '../src/levels/index.js';
import { playground } from '../src/levels/playground.js';

function storage(text = null) {
  return { getItem: () => text, setItem: (key, value) => { text = value; } };
}
const plain = toolsOf({ black: 20 }, ['pen']);
const all = toolsOf(playground.ink, playground.brushes);

test('every tool keeps its number in every level', () => {
  assert.deepEqual(plain, ['pen', 'bucket', 'pencil', 'eraser']);
  assert.deepEqual(plain.map(keyOf), ['1', '4', '5', '6']);
  assert.deepEqual(all.map(keyOf), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
  for (const { ink, brushes, tilt, burrows } of levels) {
    const tools = toolsOf(ink, brushes);
    assert.ok(tools.length || tilt || burrows, 'something to do it with');
    // Without a pen there is nothing to sketch, fill or rub out either.
    for (const id of ['bucket', 'pencil', 'eraser']) assert.equal(tools.includes(id), tools.some(isPen));
  }
});

test('each brush is a tool of its own, and they can be on both buttons', () => {
  const mouse = new MouseTools(all, storage());
  mouse.pick('marker', 'left');
  mouse.pick('fineTip', 'right');
  assert.deepEqual(mouse.held, { left: 'marker', right: 'fineTip' });
  const alone = new MouseTools(toolsOf({ black: 20 }, ['marker']), storage());
  assert.deepEqual(alone.held, { left: 'marker', right: 'eraser' });
});

test('a pen that was stored under the name of its ink is still there', () => {
  assert.deepEqual(new MouseTools(plain, storage('{"left":"bucket","right":"black"}')).held, { left: 'bucket', right: 'pen' });
});

test('the pen starts on the left button and the eraser on the right one', () => {
  assert.deepEqual(new MouseTools(plain, storage()).held, { left: 'pen', right: 'eraser' });
});

test('any tool can go on either button, and is still there in the next level and visit', () => {
  const kept = storage();
  const mouse = new MouseTools(plain, kept);
  mouse.pick('bucket', 'right');
  assert.deepEqual(mouse.held, { left: 'pen', right: 'bucket' });
  assert.deepEqual(new MouseTools(plain, kept).held, { left: 'pen', right: 'bucket' });
});

test('picking what the other button holds swaps them', () => {
  const mouse = new MouseTools(plain, storage());
  mouse.pick('eraser', 'left');
  assert.deepEqual(mouse.held, { left: 'eraser', right: 'pen' });
  mouse.pick('pen', 'left');
  assert.deepEqual(mouse.held, { left: 'pen', right: 'eraser' });
});

test('a level without a chosen tool gives a usual one, and the choice comes back later', () => {
  const kept = storage();
  new MouseTools(all, kept).pick('glue', 'right');
  const mouse = new MouseTools(plain, kept);
  assert.deepEqual(mouse.held, { left: 'pen', right: 'eraser' });
  mouse.pick('glue', 'left');
  mouse.pick('bucket', 'left');
  assert.deepEqual(mouse.held, { left: 'bucket', right: 'eraser' });
  assert.deepEqual(new MouseTools(all, kept).held, { left: 'bucket', right: 'glue' });
});

test('the buttons never hold the same tool, whatever was stored', () => {
  const both = (left, right) => new MouseTools(plain, storage(JSON.stringify({ left, right }))).held;
  assert.deepEqual(both('glue', 'pen'), { left: 'bucket', right: 'pen' });
  assert.deepEqual(both('eraser', 'eraser'), { left: 'pen', right: 'eraser' });
  for (const text of ['nonsense', 'null', '{"left":5}']) {
    assert.deepEqual(new MouseTools(plain, storage(text)).held, { left: 'pen', right: 'eraser' });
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
  assert.deepEqual(mouse.held, { left: 'pen', right: 'bucket' });
});

test('no level or visit starts in plan mode', () => {
  const kept = storage();
  const mouse = new MouseTools(plain, kept);
  mouse.pick('eraser', 'left');
  assert.deepEqual(mouse.held, { left: 'eraser', right: 'pen' });
  assert.deepEqual(new MouseTools(plain, kept).held, { left: 'pen', right: 'eraser' });
  mouse.pick('bucket', 'right');
  assert.deepEqual(new MouseTools(plain, kept).held, { left: 'pen', right: 'bucket' });
});

test('a pick for the right button never starts plan mode', () => {
  const mouse = new MouseTools(plain, storage());
  mouse.pick('pen', 'right');
  assert.deepEqual(mouse.held, { left: 'bucket', right: 'pen' });
  mouse.pick('pencil', 'right');
  assert.equal(mouse.isPlanning, false);
});
