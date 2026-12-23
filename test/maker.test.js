import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { sizeOf, unite } from '../src/core/clip.js';
import { buildLevel } from '../src/core/level.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { signedArea } from '../src/ink/geometry.js';
import { add, areaFrom, boxPoints, crop, cut, emptyLand, floorAt, refit, straighten, toArea } from '../src/maker/land.js';
import { readLink, writeLink } from '../src/maker/link.js';
import { copyOf, isBetter, levelOf, readPage, STARTERS, SUPPLIES, wholeLand, worriesOf } from '../src/maker/page.js';
import { Shelf } from '../src/maker/shelf.js';
import { boxOf, hasRoom, make, placed, settled, stretched, THINGS, turned } from '../src/maker/things.js';

before(loadPhysics);

const box = (left, bottom, right, top) => areaFrom(boxPoints({ left, right, bottom, top }));
const blank = () => copyOf(STARTERS[0]);
const near = (a, b, off = 0.02) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`);

/** Build a page's level like the game does, and look into it. */
function build(page, look) {
  const data = levelOf(page);
  const physics = createPhysics();
  const { RAPIER, world } = physics;
  const level = buildLevel(data, { RAPIER, world, physics, scene: new THREE.Scene() });
  physics.step(1 / 60);
  look({ data, level, physics, RAPIER, world });
  physics.dispose();
}

for (const page of STARTERS) {
  test(`${page.name}: it can be read back, the start is clear and the exit stands on the ground`, () => {
    assert.deepEqual(readPage(copyOf(page)), page);
    assert.deepEqual(worriesOf(page), []);
    build(page, ({ data, RAPIER, world }) => {
      for (const { points } of data.solids) assert.ok(signedArea(points) > 0);
      assert.equal(world.intersectionWithShape(data.spawn, 0, new RAPIER.Cuboid(0.25, 0.79)), null);
      const down = new RAPIER.Ray({ x: data.exit.x, y: data.exit.y + 1 }, { x: 0, y: -1 });
      near(world.castRay(down, 2, true).timeOfImpact, 1);
    });
  });
}

test('a page with one of everything makes a level that can be built', () => {
  const page = blank();
  Object.keys(THINGS).filter((k) => !page.things.some((t) => t.k === k)).forEach((k, i) => page.things.push({ ...make(k, { x: 3 + i, y: 1 }), way: THINGS[k].ways ? 1 : undefined }));
  Object.assign(page, { tilt: true, rain: true, burning: true, ink: Object.fromEntries(Object.entries(SUPPLIES).map(([id, [usual]]) => [id, usual])), brushes: ['fineTip', 'pen', 'marker'] });
  const clean = readPage(page);
  assert.equal(clean.things.length, Object.keys(THINGS).length + 1);
  build(clean, ({ data, level }) => {
    assert.ok(level.movers.length > 10);
    for (const key of ['apples', 'basket', 'crates', 'blocks', 'balls', 'boulders', 'seesaws', 'swings', 'pinwheels', 'thorns', 'fires', 'stains', 'water', 'winds', 'clouds']) assert.ok(data[key], key);
  });
});

test('a wobbly box becomes a straight one on the grid, whichever way it was drawn', () => {
  const wobbly = [];
  const corners = [[1.1, 2.05], [6.1, 1.9], [5.95, 4.1], [0.95, 3.9]];
  corners.forEach(([x, y], i) => {
    const [bx, by] = corners[(i + 1) % 4];
    for (let k = 0; k < 20; k++) wobbly.push({ x: x + ((bx - x) * k) / 20 + 0.05 * Math.sin(k * 3), y: y + ((by - y) * k) / 20 + 0.05 * Math.cos(k * 5) });
  });
  for (const points of [wobbly, [...wobbly].reverse()]) {
    const area = straighten(points);
    assert.equal(area.length, 1);
    assert.equal(area[0].length, 4);
    near(sizeOf(area), 10);
  }
  assert.equal(straighten([{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0.1, y: 0.1 }]), null);
});

test('new ground takes the place of other kinds, and cutting takes away all of them', () => {
  let ground = add(emptyLand(), 'grass', box(0, 0, 10, 2));
  ground = add(ground, 'stone', box(4, 0, 6, 4));
  near(sizeOf(toArea(ground.grass)), 16);
  near(sizeOf(toArea(ground.stone)), 8);
  ground = cut(ground, box(0, 1, 10, 5));
  near(sizeOf(toArea(ground.grass)) + sizeOf(toArea(ground.stone)), 10);
});

test('a floor follows the edge of the page out, and is cut off where it comes in', () => {
  const from = { left: 0, right: 20, bottom: -4, top: 10 };
  const floor = add(emptyLand(), 'grass', box(0, -4, 20, 0));
  const longer = refit(floor, from, { ...from, right: 30, bottom: -6 });
  near(sizeOf(toArea(longer.grass)), 30 * 6);
  near(sizeOf(toArea(refit(floor, from, { ...from, left: 5 }).grass)), 15 * 4);
  near(sizeOf(toArea(crop(floor, { ...from, right: 1 }).grass)), 4);
});

test('a closed cave is hollow, and its edge is drawn without the seam that leads to it', () => {
  const page = blank();
  page.ground = cut(page.ground, box(10, -3, 14, -1));
  build(page, ({ data, RAPIER, world }) => {
    const [grass] = data.solids;
    assert.equal(grass.rings.length, 2);
    assert.equal(world.intersectionWithShape({ x: 12, y: -2 }, 0, new RAPIER.Ball(0.8)), null);
    for (const at of [{ x: 12, y: -0.5 }, { x: 20, y: -2 }, { x: 9, y: -2 }]) assert.ok(world.intersectionWithShape(at, 0, new RAPIER.Ball(0.1)), 'solid');
  });
});

test('ground in mid-air is glued to the page, and ground that stands is not', () => {
  const page = blank();
  page.ground = add(page.ground, 'stone', unite(box(5, 4, 8, 5), box(12, 0, 13, 3)));
  const { solids } = levelOf(page);
  assert.deepEqual(solids.map(({ superglue = false }) => superglue), [false, true, false]);
});

test('an old page with steel ground and magnet ink has stone there and no magnets', () => {
  const { ground, ...page } = blank();
  const rings = add(ground, 'stone', box(5, 4, 8, 5));
  const read = readPage({ ...page, ground: { grass: rings.grass, stone: rings.stone, steel: [[1200, 0, 1300, 0, 1300, 300, 1200, 300]] }, ink: { black: 80, magnet: 30 } });
  near(sizeOf(toArea(read.ground.stone)), 6);
  assert.deepEqual(read.ink, { black: 80 });
});

test('a player can not get out at the sides, and falls where the floor is open', () => {
  const page = blank();
  page.ground = cut(page.ground, box(10, -4, 14, 0));
  const land = wholeLand(page);
  assert.ok(floorAt(land, -0.5, 5) > 20);
  assert.ok(floorAt(land, 30.5, 5) > 20);
  assert.equal(floorAt(land, 12, 5), null);
});

test('things land on the ground or on each other, and doors need ground', () => {
  const page = blank();
  const land = wholeLand(page);
  const crate = placed(make('crate', { x: 0, y: 0 }), { x: 6, y: 0.3 }, land, []);
  near(boxOf(crate).bottom, 0);
  const second = placed(make('crate', { x: 0, y: 0 }), { x: 6.25, y: 1.8 }, land, [crate]);
  near(boxOf(second).bottom, 1);
  near(placed(page.things[1], { x: 9, y: 7 }, land, []).y, 0);
  const holed = wholeLand({ ...page, ground: cut(page.ground, box(10, -4, 14, 0)) });
  assert.equal(placed(page.things[1], { x: 12, y: 3 }, holed, []), null);
});

test('what stands on the ground follows it, and nothing stays buried', () => {
  const page = blank();
  const crate = placed(make('crate', { x: 0, y: 0 }), { x: 6, y: 0.5 }, wholeLand(page), []);
  page.ground = add(page.ground, 'grass', box(0, 0, 30, 2));
  const [start, door, , , moved] = settled([...page.things, crate], wholeLand(page));
  near(start.y, 2);
  near(door.y, 2);
  near(boxOf(moved).bottom, 2);
});

test('a corner that is dragged changes the size within limits, and what lies on the ground stays there', () => {
  const crate = { ...make('crate', { x: 5, y: 0.5 }) };
  const big = stretched(crate, { x: 9, y: 0 });
  assert.equal(big.size, 3);
  near(boxOf(big).bottom, 0);
  const wind = stretched({ ...make('wind', { x: 0, y: 0 }) }, { x: 10, y: 1 });
  assert.deepEqual([wind.w, wind.h, wind.y], [10, 4, 1]);
  assert.equal(turned(turned(turned(turned(wind)))).way, 0);
});

test('water fills the hollow it is put in, from bank to bank', () => {
  const { water } = levelOf(STARTERS[3]);
  assert.equal(water.length, 1);
  near(water[0].x, 11);
  near(water[0].x + water[0].w, 30);
  const page = copyOf(STARTERS[3]);
  page.things.push(make('water', { x: 22, y: -2 }));
  assert.equal(levelOf(page).water.length, 1);
  assert.equal(worriesOf(page).length, 1);
});

test('thorns follow the ground, and stop at an edge', () => {
  const { thorns } = levelOf(STARTERS[4]);
  const { points } = thorns[0];
  near(points[0].x, 17);
  near(points.at(-1).x, 31);
  assert.equal(points.length, 3);
  const gap = copyOf(STARTERS[1]);
  gap.things.push({ ...make('thorns', { x: 10, y: 0 }), w: 6 });
  near(levelOf(gap).thorns[0].points.at(-1).x, 11, 0.3);
});

test("the maker's own run sets the grades", () => {
  const page = blank();
  assert.equal(levelOf(page).par, 27);
  page.run = { used: 3000, seconds: 12 };
  const { par, time } = levelOf(page);
  assert.deepEqual([par, time], [12, 36]);
  assert.ok(isBetter({ used: 2000, seconds: 12 }, page.run));
  assert.ok(!isBetter({ used: 5000, seconds: 12 }, page.run));
});

test('a page survives a link', async () => {
  const page = copyOf(STARTERS[4]);
  Object.assign(page, { id: 'abc', name: 'Ünder the hill', ink: { black: 50, glue: 8 }, brushes: ['pen', 'marker'], tilt: true, run: { used: 1234, seconds: 9.5 } });
  const text = await writeLink(page);
  assert.match(text, /^[\w-]+$/);
  assert.ok(text.length < 900, `${text.length} letters`);
  assert.deepEqual(await readLink(text), { ...page, id: null });
  for (const bad of ['', 'x', '1', `1${'A'.repeat(50)}`, text.slice(0, 60), `2${text.slice(1)}`]) await assert.rejects(readLink(bad));
});

test('what comes in a link is checked', () => {
  const bad = (change) => assert.throws(() => readPage({ ...blank(), ...change }));
  bad({ size: { left: 0, right: 5000, bottom: 0, top: 10 } });
  bad({ size: { left: 0, right: NaN, bottom: 0, top: 10 } });
  bad({ things: [] });
  bad({ ground: { grass: [[0, 0, 'x', 0, 1, 1]] } });
  bad({ ground: { grass: [Array.from({ length: 9000 }, (_, i) => i % 700)] } });
  bad({ things: [...blank().things, { k: 'crate', x: null, y: 0 }] });
  const crowd = Array.from({ length: 300 }, (_, i) => ({ ...make('crate', { x: i % 30, y: 5 }), size: 1e9 }));
  const page = readPage({ ...blank(), name: 'a'.repeat(500), things: [...blank().things, ...crowd, { k: '__proto__', x: 0, y: 0 }], ink: { black: 1e9, fold: 3 }, brushes: ['nope'] });
  assert.equal(page.name.length, 28);
  assert.equal(page.things.length, 64);
  assert.ok(page.things.every(({ size = 0 }) => size <= 3));
  assert.deepEqual(page.ink, { black: 300 });
  assert.deepEqual(page.brushes, ['pen']);
  assert.ok(!hasRoom(page.things, 'crate'));
});

test('the shelf keeps pages, and leaves out what it can not read', () => {
  const saved = new Map();
  const storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  const shelf = new Shelf(storage);
  assert.equal(shelf.last, null);
  const [a, b] = [blank(), copyOf(STARTERS[1])];
  shelf.keep(a);
  shelf.keep(b);
  a.name = 'Mine';
  shelf.keep(a);
  assert.deepEqual(new Shelf(storage).pages.map(({ name }) => name), ['Mine', 'Big gap']);
  assert.equal(new Shelf(storage).last.id, a.id);
  shelf.remove(a.id);
  assert.deepEqual(new Shelf(storage).pages.map(({ id }) => id), [b.id]);
  saved.set('ink-inc.own-pages', JSON.stringify([{ id: 'x' }, b]));
  assert.equal(new Shelf(storage).pages.length, 1);
  const full = new Shelf({ getItem: () => null, setItem() { throw new Error('full'); } });
  full.keep(blank());
  assert.equal(full.isKept, false);
});
