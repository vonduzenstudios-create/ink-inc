import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { checkRun } from '../server/check.js';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { brushOf, cutDrawing, erasedFromParts } from '../src/ink/cut.js';
import { dist, pathLength } from '../src/ink/geometry.js';
import { dip, INKS } from '../src/ink/inks.js';
import { weightOf, weldsBetween } from '../src/ink/parts.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { decode, encode } from '../src/replay/format.js';

const ink = dip('black');
const { width } = INKS.whiteout;
const circle = (x, y, r) => Array.from({ length: 91 }, (_, i) => ({ x: x + r * Math.cos((i / 45) * Math.PI), y: y + r * Math.sin((i / 45) * Math.PI) }));
const brush = (...points) => brushOf([points], width);

before(loadPhysics);

const part = (points, brushed = ink) => makePart(createPhysics(), shapeStroke(points), brushed);
const kg = (parts) => weightOf({ parts });

test('a line falls into two pieces, clear of the brush, that weigh what is left', () => {
  for (const id of ['pen', 'marker']) {
    const bar = part([{ x: 0, y: 0 }, { x: 6, y: 0 }], dip('black', id));
    const across = brush({ x: 2, y: 1 }, { x: 2, y: -1 });
    const w = bar.ink.width;
    assert.ok(Math.abs(erasedFromParts([bar], across) - width * w) < 1e-3);
    const groups = cutDrawing([bar], [], across);
    assert.equal(groups.length, 2);
    const [left, right] = groups.map(({ parts: [p] }) => p);
    assert.ok(Math.abs(left.points.at(-1).x + w / 2 - 1.6) < 0.03, 'the round end stops at the brush');
    assert.ok(Math.abs(right.points[0].x - w / 2 - 2.4) < 0.03);
    assert.ok(Math.abs(kg([left]) - pathLength(left.points) * w * ink.density) < 1e-6);
  }
});

test('brushing past a line takes nothing', () => {
  const bar = part([{ x: 0, y: 0 }, { x: 6, y: 0 }]);
  const beside = brush({ x: 1, y: 0.6 }, { x: 5, y: 0.6 });
  assert.equal(erasedFromParts([bar], beside), 0);
  assert.deepEqual(cutDrawing([bar], [], beside)[0].parts, [bar]);
});

test('a hollow shape and a balloon turn into an open line', () => {
  for (const gas of [null, dip('helium')]) {
    const loop = part(circle(0, 0, 1.5));
    if (gas) loop.fill.pour(9, gas);
    assert.equal(erasedFromParts([loop], brush({ x: 0, y: 0 })), 0, 'there is nothing to erase inside');
    const [{ parts }, ...others] = cutDrawing([loop], [], brush({ x: 1.5, y: 0 }));
    assert.equal(others.length + parts.length, 1);
    assert.deepEqual([parts[0].closed, parts[0].fill], [false, null]);
    assert.ok(dist(parts[0].points[0], parts[0].points.at(-1)) > width);
  }
});

test('a balloon that bursts tears open in several places, but the line it touches there stays whole', () => {
  const loop = part(circle(0, 0, 1));
  loop.fill.pour(9, dip('helium'));
  const tail = part([{ x: 1, y: 0 }, { x: 4, y: 0 }]);
  const rips = brushOf([[{ x: 1, y: 0 }], [{ x: -0.5, y: 0.866 }], [{ x: -0.5, y: -0.866 }]], 0.3);
  const parts = cutDrawing([loop, tail], [], rips, loop).flatMap((group) => group.parts);
  assert.equal(parts.length, 4);
  assert.ok(parts.includes(tail) && parts.every(({ closed }) => !closed));
});

test('a filled shape keeps its ink on both sides of a cut, and nothing gets lost', () => {
  for (const share of [0.3, 1]) {
    const disc = part(circle(0, 0, 1.5));
    disc.fill.pour(disc.fill.area * share, ink);
    const before = kg([disc]);
    const cuts = [brush({ x: 0, y: 3 }, { x: 0, y: -3 }), brush({ x: -1, y: 0 })];
    let parts = [disc];
    for (const cut of cuts) parts = cutDrawing(parts, [], cut).flatMap((group) => group.parts);
    assert.equal(parts.length, 2);
    for (const { fill } of parts) {
      assert.ok(Math.abs(fill.share - share) < 1e-6);
      assert.ok(!fill.takes(ink) && !fill.takes(dip('helium')));
    }
    if (share < 1) continue;
    const region = Math.PI * (1.5 + ink.width / 2) ** 2;
    assert.ok(Math.abs(before / ink.density - region) < 0.05);
    let there = [disc];
    let erased = 0;
    for (const cut of cuts) {
      erased += erasedFromParts(there, cut);
      there = cutDrawing(there, [], cut).flatMap((group) => group.parts);
    }
    // Sharp corners become round, like the end of a line.
    const lost = (before - kg(parts)) / ink.density - erased;
    assert.ok(lost > -0.02 && lost < 0.08, `${lost}`);
  }
});

test('a hole in the middle of a filled shape leaves its outline whole', () => {
  const disc = part(circle(0, 0, 1.5));
  disc.fill.pour(disc.fill.area, ink);
  const [{ parts: [ring] }] = cutDrawing([disc], [], brush({ x: 0, y: 0 }));
  assert.equal(ring.rims.length, 1);
  assert.ok(Math.abs(pathLength(ring.rims[0]) - 3 * Math.PI) < 0.1);
  const physics = createPhysics();
  const { body } = createBody(physics, [ring]);
  physics.step(1 / 60);
  const { x, y } = body.translation();
  const solidAt = (p) => Array.from({ length: body.numColliders() }, (_, i) => body.collider(i)).some((c) => c.containsPoint(p));
  assert.deepEqual([solidAt({ x: x + 0.2, y }), solidAt({ x: x + 0.9, y })], [false, true]);
});

test('welds hold what they still touch', () => {
  const [post, beam] = [part([{ x: 0, y: 0 }, { x: 0, y: 4 }]), part([{ x: -2, y: 2 }, { x: 4, y: 2 }])];
  const welds = weldsBetween(beam, post);
  const outside = cutDrawing([post, beam], welds, brush({ x: 2, y: 2 }));
  assert.deepEqual(outside.map(({ parts }) => parts.length).sort(), [1, 2]);
  const crossing = cutDrawing([post, beam], welds, brush({ x: 0, y: 2 }));
  assert.equal(crossing.length, 4);
});

test('the score server wants fluid for the ink that was erased', async () => {
  const level = {
    id: 'test', spawn: { x: 0, y: 1 }, exit: { x: 0.5, y: 0.2 }, bounds: { left: -10, right: 20, bottom: -4, top: 12 }, time: 30,
    ink: { black: 5, whiteout: 5 }, solids: [{ points: [{ x: -12, y: -6 }, { x: 22, y: -6 }, { x: 22, y: 0 }, { x: -12, y: 0 }], color: 0 }],
  };
  const frames = 30;
  const still = (value) => Array(frames).fill(value);
  const disc = part(circle(0, 0, 1.5));
  disc.fill.pour(9, ink);
  const [{ parts: [piece] }] = cutDrawing([disc], [], brush({ x: 1.5, y: 0 }));
  const flat = (points) => points.flatMap(({ x, y }) => [Math.round(x * 100), Math.round(y * 100)]);
  const saved = { ink: 'black', brush: 'pen', width: 18, closed: true, blots: [], full: 1000, fill: 'black' };
  const body = (from, to, one) => ({ from, to, hubs: [], bends: {}, parts: [one], x: Array(to - from).fill(500), y: Array(to - from).fill(300), angle: Array(to - from).fill(0) });
  const { places, reach } = piece.scribble;
  const run = (paid, again = []) => ({
    v: 1, level, share: 1 - (paid + again.reduce((a, b) => a + b, 0)) / 10000, frames, ticks: frames, clock: 60, exit: 20,
    player: { x: still(0), y: still(100), pose: still(0), speed: still(0), ledgeX: still(0), ledgeY: still(0), climb: still(0), left: still(0), right: still(0) },
    movers: [], lines: [], pours: [], events: [],
    bodies: [
      body(0, 11, { ...saved, points: flat(disc.points) }),
      body(11, 30, { ...saved, points: flat(piece.points), rims: piece.rims.map(flat), scribble: [...flat(places), Math.round(reach * 100)] }),
    ],
    paints: [paid, ...again].map((spent) => ({ at: 10, until: 30, ink: 'whiteout', width: 80, points: [650, 300], spent })),
  });
  const due = Math.round(erasedFromParts([disc], brush({ x: 1.5, y: 0 })) * 1000);
  const back = await decode(await encode(run(due)));
  assert.deepEqual(back.bodies[1].parts[0].rims, piece.rims.map(flat));
  assert.equal(checkRun(back, level).used, due);
  assert.doesNotThrow(() => checkRun(run(due, [30]), level), 'time stood still, so the same ink shows twice');
  assert.throws(() => checkRun(run(due >> 2), level), /a cut that takes/);
});
