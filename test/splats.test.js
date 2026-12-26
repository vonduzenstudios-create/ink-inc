import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inkDepths, thrown } from '../src/visuals/splatArt.js';
import { Splats } from '../src/visuals/splats.js';

const run = (splats, seconds) => {
  for (let i = 0; i < seconds * 60; i++) splats.update(1 / 60);
};

test('a splat stays for a moment, fades, and is taken off the page', () => {
  const splats = new Splats();
  splats.add(1, 2, 1.2, 0x141416, 'star');
  splats.add(3, 2, 0.3, 0x141416);
  run(splats, 1.5);
  assert.equal(splats.root.children.length, 2);
  assert.equal(splats.root.children[0].material.uniforms.faded.value, 0);
  run(splats, 3);
  assert.ok(splats.root.children[0].material.uniforms.faded.value > 0.2);
  run(splats, 6);
  assert.equal(splats.root.children.length, 0);
});

test('the page never holds more than 80 splats', () => {
  const splats = new Splats();
  for (let i = 0; i < 100; i++) splats.add(i, 0, 0.3, 0x141416);
  assert.equal(splats.root.children.length, 80);
  splats.clear();
  assert.equal(splats.root.children.length, 0);
});

test('no two splats of a shape are the same, but blots stay near their place', () => {
  const blobs = [{ x: 0.5, y: 0, r: 0.1 }, { x: 0, y: 0.4, r: 0.05 }];
  assert.notDeepEqual(thrown(blobs), thrown(blobs));
  for (let i = 0; i < 200; i++) {
    thrown(blobs).forEach(({ x, y, r }, k) => {
      assert.ok(Math.hypot(x - blobs[k].x, y - blobs[k].y) < 0.17);
      assert.ok(r > 0);
    });
  }
});

test('ink is deep in the middle of a blot and there is none far from it', () => {
  const n = 64;
  const depths = inkDepths([{ x: 0, y: 0, r: 0.3 }], n);
  assert.equal(depths[(n / 2) * n + n / 2], 255);
  assert.equal(depths[0], 0);
});
