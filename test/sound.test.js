import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEATHS } from '../src/deaths/index.js';
import { INKS, BRUSHES } from '../src/ink/inks.js';
import { Crowd } from '../src/sound/crowd.js';
import { paceOf } from '../src/sound/engine.js';
import { gravityAt, knockSound, LiveKnocks, rubbing, savedKnocks, savedMotion } from '../src/sound/knocks.js';
import { BAR, notesOf, ROUND_BARS } from '../src/sound/music.js';
import { samplesOf } from '../src/sound/samples.js';
import { Settings } from '../src/sound/settings.js';
import { SOUNDS, TOOL_SOUNDS } from '../src/sound/sounds.js';

test('every sound can be made, is as loud as it says, and starts and ends without a click', () => {
  for (const [name, { file, source, peak, loop, versions = 1 }] of Object.entries(SOUNDS)) {
    if (file) {
      assert.ok(source, `${name} comes from a file, so it needs a source with its license`);
      continue;
    }
    for (let v = 0; v < versions; v++) {
      const samples = samplesOf(name, v);
      assert.ok(samples.every(Number.isFinite), `${name} has only numbers`);
      const top = samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
      assert.ok(Math.abs(top - peak) < 0.01, `${name} peaks at ${top}`);
      const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
      assert.ok(Math.abs(mean) < peak * 0.05, `${name} is centred, not ${mean}`);
      if (loop) {
        // Where it starts over, it must not jump further than it does elsewhere.
        const steps = samples.slice(1).map((x, i) => Math.abs(x - samples[i]));
        const most = steps.reduce((a, b) => Math.max(a, b), 0);
        assert.ok(Math.abs(samples[0] - samples.at(-1)) <= most, `${name} repeats without a click`);
      } else assert.ok(Math.abs(samples.at(-1)) < 0.01, `${name} ends in silence`);
    }
  }
});

test('every tool and death that the game has now has a sound of its own', () => {
  const tools = [...Object.keys(BRUSHES), 'bucket', 'pencil', 'eraser', ...Object.keys(INKS).filter((id) => INKS[id].tool || INKS[id].fillOnly)];
  for (const id of ['pen', 'marker', 'fineTip', 'bucket', 'pencil', 'eraser', 'helium', 'glue', 'whiteout', 'watercolor']) {
    assert.ok(tools.includes(id) && TOOL_SOUNDS[id], id);
  }
  for (const { name } of Object.values(TOOL_SOUNDS)) assert.ok(SOUNDS[name].loop, name);
  for (const kind of ['burst', 'squash', 'rollOver', 'bleed', 'suffocate', 'burn']) assert.ok(kind in DEATHS && kind in SOUNDS, kind);
});

test('what is heavy or fast is louder, and what is heavy is deeper', () => {
  const [slow, fast] = [2, 8].map((speed) => knockSound({ mass: 80, speed }));
  const [light, heavy] = [20, 600].map((mass) => knockSound({ mass, speed: 5 }));
  assert.ok(fast.gain > slow.gain * 2 && fast.bright > slow.bright);
  assert.ok(heavy.gain > light.gain * 1.5 && heavy.rate < light.rate);
});

test('many knocks at once stay about as loud as a few', () => {
  const power = (count) => {
    const crowd = new Crowd();
    let sum = 0;
    for (let i = 0; i < count; i++) sum += crowd.admit(`thing ${i % 7}`, { gap: 0.04, crowded: true }, 0.6, i * (0.3 / count)) ** 2;
    return Math.sqrt(sum);
  };
  assert.ok(power(200) < power(4) * 1.6, `${power(200)} for 200 and ${power(4)} for 4`);
  const crowd = new Crowd();
  assert.ok(crowd.admit('crate', {}, 0.2, 0) > 0);
  assert.equal(crowd.admit('crate', {}, 0.2, 0.01), 0, 'the same again right behind it');
  assert.ok(crowd.admit('crate', {}, 0.9, 0.02) > 0, 'but not if it is much louder');
});

test('sounds of the world slow down with time and stop with it', () => {
  assert.equal(paceOf(1), 1);
  assert.equal(paceOf(0), 0);
  assert.ok(paceOf(0.04) > 0.2 && paceOf(0.04) < 0.4);
});

test('a replay tells when something hit the ground, and how fast', () => {
  const thing = { mass: 80, size: 0.5 };
  // It falls from 4 metres, which takes 38 steps, and stays where it lands.
  const y = Array.from({ length: 90 }, (_, i) => Math.round(100 * Math.max(0.5, 4.5 - 10 * (i / 60) ** 2)));
  const flat = y.map(() => 0);
  const knocks = savedKnocks(thing, { x: flat, y, angle: flat }, 100);
  assert.equal(knocks.length, 1);
  assert.ok(Math.abs(knocks[0].frame - 138) <= 3, `at frame ${knocks[0].frame}`);
  assert.ok(Math.abs(knocks[0].speed - 12.6) < 2, `at ${knocks[0].speed} m/s`);
});

test('on a tipped page, sliding along with gravity is no knock', () => {
  // A second of free fall on a page that is tipped by 30 degrees.
  const { x: gx, y: gy } = gravityAt(Math.PI / 6);
  const track = (g) => Array.from({ length: 60 }, (_, i) => Math.round(50 * g * (i / 60) ** 2));
  const fall = { x: track(gx), y: track(gy), angle: track(0) };
  assert.ok(gx > 0 && gy < 0);
  assert.equal(savedKnocks({ mass: 80, size: 0.5 }, fall, 0, () => Math.PI / 6).length, 0);
  assert.equal(savedMotion({}, fall, 30, Math.PI / 6).isHeld, false);
  assert.equal(savedMotion({}, { x: track(0), y: track(0), angle: track(0) }, 30, Math.PI / 6).isHeld, true);
});

test('what a magnet pulls or holds makes no knock until it hits something', () => {
  const pull = { x: 0, y: 6000 };
  const body = { isDynamic: () => true, isSleeping: () => false, angvel: () => 0, mass: () => 10, userForce: () => pull, translation: () => ({ x: 0, y: 0 }) };
  const dt = 1 / 60;
  const gravity = gravityAt(0);
  const heard = [];
  const knocks = new LiveKnocks();
  const rises = (gravity.y + pull.y / 10) * dt;
  [0, rises, rises * 2, 0, 0, 0].forEach((vy, step) => {
    knocks.watch([{ key: body, body: { ...body, linvel: () => ({ x: 0, y: vy }) }, size: 1 }], dt, gravity, () => false, () => heard.push(step));
  });
  assert.deepEqual(heard, [3]);
});

test('a wheel rolls, a box scrapes, and what falls or rides on wheels does neither', () => {
  const move = (change, spin = 0) => rubbing([{ thing: { mass: 80, size: 1, material: 'hollow', frame: false, x: 0, ...change }, vx: 5, vy: 0, spin, isHeld: true, ...change }]);
  assert.ok(move({}, -5).roll > 0 && move({}, -5).scrape === 0);
  assert.ok(move({}).scrape > 0 && move({}).roll === 0);
  for (const change of [{ frame: true }, { isHeld: false }]) assert.deepEqual([move(change).roll, move(change).scrape], [0, 0]);
});

test('the music goes on without repeating, in time and in tune', () => {
  const bars = Array.from({ length: ROUND_BARS * 4 }, (_, n) => notesOf(n));
  assert.ok(BAR * ROUND_BARS > 120, 'a round is over two minutes long');
  const inC = new Set([0, 2, 4, 5, 7, 9, 11]);
  bars.slice(0, ROUND_BARS).flat().forEach(({ name, note, at, gain }) => {
    assert.ok(name in SOUNDS && at >= 0 && at < 4 && gain > 0 && gain < 1);
    if (SOUNDS[name].note !== 60) assert.ok(inC.has(note % 12), `${name} plays ${note}`);
  });
  assert.ok(bars.slice(0, ROUND_BARS).some((bar) => !bar.length), 'it rests now and then');
  assert.notDeepEqual(bars.slice(0, ROUND_BARS), bars.slice(ROUND_BARS * 3).map((bar) => bar), 'and no round is like another');
  assert.deepEqual(notesOf(12), notesOf(12));
});

test('volumes and mute are remembered, and nonsense in the storage is not', () => {
  const store = new Map();
  const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  new Settings(storage).set({ music: 0.2, muted: true });
  const again = new Settings(storage);
  assert.deepEqual([again.music, again.muted], [0.2, true]);
  assert.equal(new Settings(null).muted, false);
  for (const text of ['{', '{"music":7,"sound":"loud"}', 'null', '[]']) {
    store.set('ink-inc.sound', text);
    const { sound, music } = new Settings(storage);
    assert.ok(sound > 0 && sound <= 1 && music > 0 && music <= 1, text);
  }
});
