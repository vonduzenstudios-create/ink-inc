import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { PRACTICE, Wallet, worthOf } from '../src/catalog/wallet.js';
import { CLOTHES } from '../src/looks/clothes.js';
import { FACES } from '../src/looks/faces.js';
import { HATS } from '../src/looks/hats.js';
import { cleanLook, itemOf, ITEMS, SLOTS } from '../src/looks/items.js';
import { shapedSplat } from '../src/looks/splatShapes.js';
import { Trail } from '../src/looks/trail.js';
import { Figure } from '../src/player/figure.js';
import { idle } from '../src/player/poses.js';

const priceOf = (id) => itemOf(id).price;

const shelf = () => {
  const saved = new Map();
  return { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
};

test('a page pays for its best run once, and then for what a better one adds', () => {
  const wallet = new Wallet({ storage: shelf() });
  assert.equal(wallet.finish('a', 700), worthOf(700));
  assert.equal(wallet.finish('a', 700), PRACTICE);
  assert.equal(wallet.finish('a', 1000), 30);
  assert.equal(wallet.finish('a', 1001), PRACTICE);
  assert.equal(wallet.finish('b', 0), worthOf(0));
});

test('best runs from before there were points are paid once', () => {
  const storage = shelf();
  new Wallet({ storage }).payBests({ a: 800 });
  const wallet = new Wallet({ storage });
  wallet.payBests({ a: 800 });
  assert.equal(wallet.balance, worthOf(800));
});

test('buying takes points once, and what was bought survives a reload', () => {
  const storage = shelf();
  const wallet = new Wallet({ storage });
  assert.equal(wallet.buy('blue'), false);
  wallet.finish('a', 700);
  assert.equal(wallet.buy('blue'), true);
  assert.equal(wallet.buy('blue'), false);
  const later = new Wallet({ storage });
  assert.equal(later.balance, worthOf(700) - priceOf('blue'));
  assert.deepEqual(later.look, { ink: 'blue' });
  later.toggle('blue');
  assert.deepEqual(later.look, {});
  later.toggle('gold');
  assert.deepEqual(later.look, {}, 'only what they own');
});

test('two open tabs don’t undo each other', () => {
  const storage = shelf();
  const [one, two] = [new Wallet({ storage }), new Wallet({ storage })];
  one.finish('a', 700);
  two.finish('b', 700);
  assert.equal(one.buy('blue') && two.buy('green'), true);
  assert.equal(two.balance, 2 * worthOf(700) - priceOf('blue') - priceOf('green'));
  assert.equal(two.owns('blue'), true);
});

test('damaged savings keep what can still be read', () => {
  const storage = shelf();
  storage.setItem('ink-inc.wallet', JSON.stringify({ paid: { a: 100, b: 'x', c: -5 }, extra: null, owned: { later: 40 }, look: { hat: 'later', ink: 3 } }));
  const wallet = new Wallet({ storage });
  assert.equal(wallet.balance, 60);
  assert.deepEqual(wallet.look, {});
  storage.setItem('ink-inc.wallet', '{');
  assert.equal(new Wallet({ storage }).balance, 0);
});

test('a copy brings everything back, and never takes anything away', () => {
  const old = new Wallet({ storage: shelf() });
  old.finish('a', 700);
  old.buy('blue');
  const copy = old.copy({ a: 700 });
  const fresh = new Wallet({ storage: shelf() });
  assert.deepEqual(fresh.restore(`  ${copy}\n`), { a: 700 });
  assert.deepEqual([fresh.balance, fresh.look], [old.balance, old.look]);
  const other = new Wallet({ storage: shelf() });
  other.finish('a', 700);
  other.buy('green');
  other.buy('purple');
  other.restore(copy);
  assert.ok(other.owns('blue') && other.owns('green') && other.balance >= 0);
  assert.throws(() => other.restore(copy.slice(0, 30)));
  assert.throws(() => other.restore('hello'));
});

test('all 225 pages buy a lot of the catalog, but not all of it', () => {
  const all = ITEMS.reduce((sum, { price }) => sum + price, 0);
  const good = 225 * worthOf(850);
  assert.ok(good > all * 0.6 && good < all * 0.95, `${good} of ${all}`);
  assert.ok(ITEMS.some(({ price }) => price <= worthOf(400)), 'the first page buys something');
});

test('every item fits a slot and can be drawn', () => {
  assert.equal(new Set(ITEMS.map(({ id }) => id)).size, ITEMS.length);
  for (const { id, slot } of ITEMS) {
    assert.ok(SLOTS[slot], id);
    assert.deepEqual(cleanLook({ [slot]: id }), { [slot]: id });
    if (slot === 'hat') assert.ok(HATS[id], id);
    if (slot === 'face') assert.ok(FACES[id], id);
    if (slot === 'back') assert.ok(CLOTHES[id], id);
    if (slot === 'splat') assert.ok(shapedSplat(id), id);
    if (slot !== 'trail') continue;
    const trail = new Trail();
    for (let i = 0; i < 30; i++) trail.update(1 / 60, id, { x: i * 0.12, y: 0 });
    assert.ok(trail.items.length && trail.strokes.count, id);
    for (let i = 0; i < 90; i++) trail.update(1 / 60, id, { x: i * 0.2, y: 0 });
    assert.ok(trail.strokes.count < trail.strokes.capacity - 100, `${id} takes ${trail.strokes.count}`);
  }
  assert.deepEqual(cleanLook({ hat: 'blue', ink: '__proto__', nothing: 'crown' }), {});
  assert.deepEqual(cleanLook(undefined), {});
});

test('a low roof presses hats down, and leaves the rest alone', () => {
  const top = (look, room) => {
    const figure = new Figure(() => look);
    figure.draw(idle(1, 0), 1, 1, { room });
    const { count, positions } = figure.strokes;
    return Math.max(...Array.from({ length: count }, (_, i) => positions[i * 3 + 1]));
  };
  const bare = top({}, Infinity);
  for (const hat of Object.keys(HATS)) {
    assert.ok(top({ hat }, Infinity) > bare + 0.05, hat);
    assert.ok(top({ hat }, bare) < bare + 0.09, hat);
  }
});

test('a figure has room for the largest outfit, and its body is as black as ever', () => {
  const drawn = (look) => {
    const figure = new Figure(() => look);
    for (let i = 0; i < 90; i++) {
      figure.mesh.position.x += 0.1;
      figure.draw(idle(i / 60, 0), 1, i / 60);
    }
    const { count, colors, capacity } = figure.strokes;
    assert.ok(count < capacity - 100, `${JSON.stringify(look)} takes ${count}`);
    const ink = new THREE.Color(0x141416).r;
    return { count, black: Array.from({ length: count }, (_, i) => colors[i * 3]).filter((r) => Math.abs(r - ink) < 1e-6).length };
  };
  const plain = drawn({}).black;
  // What one thing takes doesn't depend on the others, so it is enough to add each to the largest ones so far.
  const largest = { ink: 'rainbow' };
  for (const [slot, table] of Object.entries({ face: FACES, back: CLOTHES, hat: HATS })) {
    const counts = Object.keys(table).map((id) => {
      const { count, black } = drawn({ ...largest, [slot]: id });
      assert.ok(black >= plain, id);
      return { id, count };
    });
    largest[slot] = counts.sort((a, b) => b.count - a.count)[0].id;
  }
});
