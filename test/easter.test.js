import assert from 'node:assert/strict';
import { test } from 'node:test';
import RAPIER from '@dimforge/rapier2d-compat';
import { Burrow } from '../src/core/easter/burrow.js';
import { crackIn, dipped, dyeOf, foundIn, GONE, mixesOf, mixOf, wentThrough } from '../src/core/easter/dye.js';
import { isDelivered } from '../src/core/goal.js';
import { eggHunt } from '../src/levels/easter/index.js';

await RAPIER.init();

const track = (points) => ({ x: points.map(([x]) => Math.round(x * 100)), y: points.map(([, y]) => Math.round(y * 100)) });
const vats = [{ x: 0, y: 0, w: 2, h: 1, dye: 'blue' }, { x: 4, y: 0, w: 2, h: 1, dye: 'yellow' }, { x: 8, y: 0, w: 2, h: 1, dye: 'water' }];

test('dyes mix, and water washes them off', () => {
  const blue = dipped(0, vats, { x: 1, y: 0.5 });
  assert.equal(dyeOf(blue), 'blue');
  assert.equal(dyeOf(dipped(blue, vats, { x: 5, y: 0.5 })), 'green');
  assert.equal(dipped(blue, vats, { x: 5, y: 1.5 }), blue, 'over the vat');
  assert.equal(dyeOf(dipped(blue, vats, { x: 9, y: 0.5 })), null);
});

test('a replay tells which dyes an egg went through, and when it broke', () => {
  const home = { x: -3, y: 0.5 };
  const path = [[-3, 0.5], [-0.5, 0.5], [0.3, 0.5], [3, 0.5], [4.2, 0.5], [6.5, 0.5], [-3, 0.5], [-2.5, 0.5]];
  assert.deepEqual(mixesOf(vats, home, track(path)).map(([at, mix]) => [at, dyeOf(mix)]), [[0, null], [2, 'blue'], [4, 'green'], [6, null]]);
});

test('a basket with a dye only takes eggs of that color', () => {
  const baskets = [{ x: 0, y: 0, w: 2, h: 1, dye: 'green' }];
  assert.ok(isDelivered(baskets, [{ x: 0, y: 0.5, mix: mixOf('green') }]));
  assert.ok(!isDelivered(baskets, [{ x: 0, y: 0.5, mix: mixOf('blue') }]));
});

test('a hidden egg counts once the player was there, and one in a giant egg only after that cracked', () => {
  const player = track([[0, 1], [5, 1], [10, 1], [5, 1]]);
  assert.equal(foundIn({ x: 5, y: 1 }, player, []), 1);
  assert.equal(foundIn({ x: 20, y: 1 }, player, []), -1);
  const giant = track([[5, 4], [5, 3], [5, GONE], [5, GONE]]);
  assert.deepEqual(crackIn(giant), { frame: 2, x: 5, y: 3 });
  assert.equal(foundIn({ inside: 0, y: 1 }, player, [giant]), 3);
  assert.equal(foundIn({ inside: 0 }, track([[0, 1], [5, 1]]), [track([[5, 3], [5, 3]])]), -1);
});

test('what falls into a rabbit hole comes out of the other one as fast', () => {
  const world = new RAPIER.World({ x: 0, y: 0 });
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -1).setLinvel(0, -12));
  const burrow = new Burrow({ a: { x: 0, y: 0 }, b: { x: 20, y: 5, way: 1 }, color: 0 });
  const shift = burrow.pass(body);
  assert.equal(shift.x, 20);
  assert.ok(shift.y > 5);
  assert.ok(Math.abs(body.linvel().y - 12) < 0.01 && body.linvel().x > 0);
  body.setTranslation({ x: 0, y: 1 }, true);
  assert.equal(burrow.pass(body), null, 'over the rim');
  assert.ok(wentThrough([{ a: { x: 0, y: 0 }, b: { x: 20, y: 5 } }], { x: 0.2, y: -0.5 }, { x: 20, y: 5.4 }));
  assert.ok(!wentThrough([{ a: { x: 0, y: 0 }, b: { x: 20, y: 5 } }], { x: 0, y: 0 }, { x: 12, y: 5 }));
});

test('every hidden egg of the egg hunt has a place or a giant egg around it', () => {
  assert.equal(eggHunt.levels.length, 10);
  for (const { id, eggs = [], boulders = [] } of eggHunt.levels) {
    for (const egg of eggs) assert.ok(egg.inside === undefined ? Number.isFinite(egg.x + egg.y) : boulders[egg.inside]?.egg, id);
  }
});
