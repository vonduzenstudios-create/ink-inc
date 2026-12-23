import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createPhysics, loadPhysics } from '../src/core/physics.js';
import { Fire } from '../src/fire/fire.js';
import { CELL, EDGE, FLAMES, PaperFire } from '../src/fire/paperFire.js';
import { dip } from '../src/ink/inks.js';
import { createBody, makePart, shapeStroke } from '../src/ink/stroke.js';
import { burningPage } from '../src/levels/burningPage.js';
import { decode, encode } from '../src/replay/format.js';
import { FireTrack } from '../src/replay/fireTrack.js';

const DT = 1 / 60;
const SHEET = { x: 0, y: 0, w: 12, h: 12, speed: 0.6, wait: 0 };
const NOBODY = { strokes: [], cords: { list: [] }, glue: { patches: [], melt() {} }, eraseAlong() {} };

before(loadPhysics);

const run = (paper, seconds, ahead) => {
  for (let i = 0; i < seconds * 60; i++) paper.update(DT, ahead);
};

/** How high the page has burned through above a place. */
function heightAt(paper, x) {
  let y = paper.bottom;
  while (y < paper.bottom + paper.rows * CELL && paper.depthAt(x, y) > EDGE) y += 0.05;
  return y;
}

const meanHeight = (paper) => [2, 4, 6, 8, 10].reduce((sum, x) => sum + heightAt(paper, x), 0) / 5;

test('a page burns upward about as fast as it should', () => {
  const paper = new PaperFire(SHEET);
  run(paper, 5);
  const early = meanHeight(paper);
  run(paper, 10);
  const speed = (meanHeight(paper) - early) / 10;
  assert.ok(Math.abs(speed - SHEET.speed) < 0.15, `${speed} m/s`);
});

test('fire climbs faster than it spreads to the side, and hardly goes down', () => {
  const paper = new PaperFire({ ...SHEET, wait: null });
  run(paper, 5);
  assert.equal(paper.isBurning, false);
  paper.light(paper.cellAt(6, 6));
  run(paper, 7);
  const reach = (dx, dy) => {
    let d = 0;
    while (d < 6 && paper.depthAt(6 + dx * d, 6 + dy * d) >= 0) d += 0.1;
    return d;
  };
  const [up, side, down] = [reach(0, 1), reach(1, 0), reach(0, -1)];
  assert.ok(up > side * 1.3 && side > down * 1.2, `${up} up, ${side} aside, ${down} down`);
});

test('a page only hurries after someone who is far ahead', () => {
  const heightWith = (ahead) => {
    const paper = new PaperFire({ ...SHEET, speed: 0.4, chases: 3 });
    run(paper, 6, ahead);
    return meanHeight(paper);
  };
  const [alone, near, far] = [heightWith(), heightWith(2), heightWith(50)];
  assert.equal(near, alone);
  assert.ok(far > alone * 2, `${far} m rather than ${alone} m`);
});

test('wet paper keeps a fire back, and water puts out what has only just caught', () => {
  const paper = new PaperFire(SHEET);
  for (let x = 0.25; x < 12; x += CELL) for (const y of [3.25, 3.75]) paper.soak(x, y);
  run(paper, 11);
  assert.ok(meanHeight(paper) < 3.6);
  const lit = paper.cellAt(5, 8);
  paper.light(lit);
  assert.equal(paper.soak(5, 8), true);
  assert.equal(paper.scorch(lit), 1);
  assert.equal(paper.past(lit), -CELL);
});

/** A 4 m pen line that lies in the air, with a fire under its left end. */
function lineInFire(weather) {
  const physics = createPhysics();
  const part = makePart(physics, shapeStroke([{ x: 0, y: 0.5 }, { x: 4, y: 0.5 }]), dip('black'));
  const stroke = { ...createBody(physics, [part]), parts: [part], welds: [] };
  const burned = [];
  const drawing = { ...NOBODY, strokes: [stroke], eraseAlong: (paths) => burned.push(...paths.flat()) };
  const fire = new Fire({ fires: [{ x: 0, y: 0, w: 1 }] }, { drawing, movers: [], getWeather: () => weather, burnUp() {} });
  return { fire, burned };
}

test('fire runs along a drawing and burns it away behind itself', () => {
  const { fire, burned } = lineInFire(null);
  const farthest = () => Math.max(0, ...fire.kindling.spots.filter(({ age }) => age >= 0).map(({ x }) => x));
  for (let i = 0; i < 60; i++) fire.update(DT, true);
  const soon = farthest();
  assert.equal(burned.length, 0);
  for (let i = 0; i < 300; i++) fire.update(DT, true);
  assert.ok(farthest() > soon + 1, `from ${soon} to ${farthest()} m`);
  assert.ok(burned.length > 0 && burned.every(({ x }) => x < farthest()));
});

test('water puts out a fire on the ground', () => {
  const weather = { isWet: () => true };
  const { fire, burned } = lineInFire(weather);
  for (let i = 0; i < 300; i++) fire.update(DT, true);
  assert.equal(fire.hearths[0].out, true);
  assert.equal(fire.isMoving, false);
  assert.equal(burned.length, 0);
});

/** A level's fire with crackers at these places, and what goes off and when. */
function crackersAt(places, fires = []) {
  const { RAPIER, world } = createPhysics();
  world.createCollider(RAPIER.ColliderDesc.cuboid(30, 1).setTranslation(0, -1));
  const movers = places.map((data) => {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(data.x, data.y).setRotation(data.angle ?? 0).setAngularDamping(data.rocket ? 5 : 0));
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.2, 0.4).setDensity(14), body);
    return { bang: 0, burns: data.bang > 0, body, outline: [{ x: -0.2, y: -0.4 }, { x: 0.2, y: -0.4 }, { x: 0.2, y: 0.4 }, { x: -0.2, y: 0.4 }], ...data };
  });
  const gone = [];
  let at = 0;
  const burnUp = (mover) => {
    mover.gone = true;
    mover.body.setEnabled(false);
    gone.push({ i: movers.indexOf(mover), at });
  };
  const fire = new Fire({ fires }, { drawing: NOBODY, movers, getWeather: () => null, burnUp });
  const wait = (seconds) => {
    for (const end = at + seconds; at < end; at += DT) {
      world.step();
      fire.update(DT, true);
    }
  };
  const untilBang = () => {
    for (let i = 0; i < 600 && !gone.length; i++) wait(DT);
    assert.equal(gone.length, 1);
  };
  return { fire, movers, gone, wait, untilBang };
}

test('firecrackers in a fire set off each other, one by one', () => {
  const { gone, wait } = crackersAt([{ x: 0, y: 0.4, bang: 1 }, { x: 2.5, y: 0.4, bang: 1 }, { x: 5, y: 0.4, bang: 1 }, { x: 14, y: 0.4, bang: 1 }], [{ x: 0, y: 0 }]);
  wait(6);
  assert.deepEqual(gone.map(({ i }) => i), [0, 1, 2]);
  assert.ok(gone[1].at - gone[0].at > 0.3 && gone[2].at - gone[1].at > 0.3);
});

test('a bang throws loose things away from it, and only the player beside it dies', () => {
  const { fire, movers, untilBang } = crackersAt([{ x: 0, y: 0.4, bang: 1 }, { x: 1.5, y: 0.4 }, { x: -9, y: 0.4 }], [{ x: 0, y: 0 }]);
  untilBang();
  assert.ok(movers[1].body.linvel().x > 3, 'it flies away');
  assert.ok(Math.abs(movers[2].body.linvel().x) < 0.01, 'too far away');
  assert.equal(fire.burnsPlayer({ x: 3, y: 0.8 }, DT), false);
  const near = crackersAt([{ x: 0, y: 0.4, bang: 1 }], [{ x: 0, y: 0 }]);
  near.untilBang();
  assert.equal(near.fire.burnsPlayer({ x: 1.2, y: 0.8 }, DT), true);
});

test('a rocket flies up before it goes off', () => {
  const { movers, untilBang } = crackersAt([{ x: 0, y: 0.6, bang: 1, rocket: true }], [{ x: 0, y: 0 }]);
  untilBang();
  const { x, y } = movers[0].body.translation();
  assert.ok(Math.abs(x) < 2 && y > 5, `${x}, ${y}`);
});

test('a page that burns kills the player, and starts over with them', () => {
  const fire = new Fire({ paper: SHEET }, { drawing: NOBODY, movers: [], getWeather: () => null, burnUp() {} });
  const stands = { x: 6, y: 3 };
  let steps = 0;
  while (!fire.burnsPlayer(stands, DT) && steps++ < 1200) fire.update(DT, true, 2.2);
  assert.ok(steps > 120 && steps < 480, `${steps} steps`);
  fire.startOver();
  assert.equal(fire.isMoving, false);
  assert.equal(fire.burnsPlayer(stands, DT), false);
});

test('a replay shows the page burning as it did', async () => {
  const { paper } = burningPage;
  const live = new PaperFire(paper);
  const page = [];
  let hurry = 1;
  const frames = 900;
  for (let at = 0; at < frames; at++) {
    if (at === 400) live.reset();
    live.update(DT, at / 40);
    const { lit, out, fresh } = live.read();
    const isFaster = live.hurry !== hurry;
    hurry = live.hurry;
    const isFresh = fresh && at > 0;
    if (lit.length || isFresh || isFaster) page.push({ at, lit: lit.sort((a, b) => a - b), out, ...(isFresh && { fresh }), ...(isFaster && { hurry: Math.round(hurry * 100) }) });
  }
  const still = Array(frames).fill(0);
  const player = Object.fromEntries(['x', 'y', 'pose', 'speed', 'ledgeX', 'ledgeY', 'climb', 'left', 'right'].map((k) => [k, still]));
  const level = { ...burningPage };
  delete level.name;
  delete level.hint;
  const saved = { v: 1, level, share: 0.5, frames, ticks: frames, exit: 0, player, movers: [], bodies: [], lines: [], pours: [], events: [], fire: { page, marks: [], hearths: [], gone: [] } };
  const back = await decode(await encode(saved));
  assert.deepEqual(back.fire, saved.fire);

  const track = new FireTrack(back, () => undefined);
  track.show(frames - 1, true);
  // Nothing looks different farther behind the front than its flames.
  const seen = (paper, i) => Math.min(FLAMES, Math.max(0, paper.past(i)));
  const off = Math.max(...Array.from(live.age, (_, i) => Math.abs(seen(live, i) - seen(track.paper, i))));
  assert.ok(off < 0.06, `${off} m off`);
  track.show(100, true);
  assert.ok(track.paper.age.some((age) => age >= 0));
});

test('a replay from before there was fire still plays', () => {
  const track = new FireTrack({ level: { fires: [{ x: 0, y: 0 }] }, frames: 10 }, () => undefined);
  track.show(5, true);
  assert.ok(track.flames.length > 0);
});
