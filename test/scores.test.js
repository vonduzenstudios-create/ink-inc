import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import { checkRun } from '../server/check.js';
import { checkName } from '../server/names.js';
import worker from '../server/worker.js';
import { levels } from '../src/levels/index.js';
import { decode, encode } from '../src/replay/format.js';
import { toBytes, toText } from '../src/scores/bytes.js';
import { boardOf, scoreOf, scoreSql, shareLeft } from '../src/scores/rules.js';
import { clock, units } from '../src/scores/text.js';

const [level] = levels;
const board = boardOf(level);
const HOME = 'https://vonduzenstudios-create.github.io';

let proxy;
let env;

before(async () => {
  proxy = await getPlatformProxy({ configPath: 'server/wrangler.jsonc', persist: false });
  env = { DB: proxy.env.DB, LIMIT: { limit: async () => ({ success: true }) } };
  const schema = await readFile('server/migrations/0001_start.sql', 'utf8');
  await env.DB.batch(schema.replace(/--.*/g, '').split(';').filter((sql) => sql.trim()).map((sql) => env.DB.prepare(sql)));
});
after(() => proxy.dispose());
beforeEach(() => env.DB.batch(['DELETE FROM runs', 'DELETE FROM players'].map((sql) => env.DB.prepare(sql))));

/** A walk through the air from the start to the exit, with one line that uses this much ink. */
function makeRun(used = 3000, { frames = 300, clock = frames, on = level } = {}) {
  const { name, hint, ...layout } = on;
  const { spawn, exit } = on;
  const still = Array(frames).fill(0);
  const track = (from, to) => Array.from({ length: frames }, (_, i) => Math.round((from + ((to - from) * i) / (frames - 1)) * 100));
  const metres = (used / 1000) * 1.7;
  return {
    v: 1,
    level: layout,
    share: shareLeft(used, on),
    frames,
    ticks: Math.max(frames, clock),
    exit: frames - 1,
    clock,
    player: { x: track(spawn.x, exit.x), y: track(spawn.y, exit.y + 0.8), pose: still, speed: still, ledgeX: still, ledgeY: still, climb: still, left: still, right: still },
    movers: [],
    bodies: [],
    lines: [{ at: 10, ink: 'black', brush: 'pen', until: 10, width: 18, points: [0, 0, Math.floor(metres * 100), 0], spent: used }],
    pours: [],
    events: [],
  };
}

const keyOf = (who) => `key-of-${who}`.padEnd(24, '-');

async function ask(path, body, more = {}) {
  const request = new Request(`https://scores.test${path}`, {
    method: body ? 'POST' : 'GET',
    body: body && JSON.stringify(body),
    headers: { Origin: HOME },
  });
  const answer = await worker.fetch(request, { ...env, ...more });
  return { status: answer.status, headers: answer.headers, ...(await answer.json()) };
}

const text = async (run) => toText(await encode(run));
const post = async (who, run, more) =>
  ask('/runs', { board, name: who, key: keyOf(who), replay: typeof run === 'string' ? run : await text(run), ...more });
const read = (who = 'nobody') => ask(`/boards/${board}?key=${keyOf(who)}`);

test('ink and time both score, and time runs out without costing ink points', () => {
  const on = { ink: { black: 10 }, time: 30 };
  assert.deepEqual(scoreOf({ used: 2000, seconds: 6 }, on), { ink: 800, time: 400, total: 1200 });
  assert.deepEqual(scoreOf({ used: 0, seconds: 500 }, on), { ink: 1000, time: 0, total: 1000 });
  assert.deepEqual(scoreOf({ used: 11000, seconds: 30 }, on), { ink: 0, time: 0, total: 0 });
});

test('ink scores against par, however much more of it the level gives', () => {
  const on = { ink: { black: 30 }, par: 10, time: 30 };
  assert.equal(scoreOf({ used: 2000, seconds: 30 }, on).ink, 800);
  assert.equal(scoreOf({ used: 25000, seconds: 30 }, on).ink, 0);
  assert.equal(shareLeft(15000, on), 0.5);
  // A page that is only tipped has no ink at all, and nothing that could cost points.
  for (const { name, ink, par, tilt, burrows } of levels) assert.ok(Object.values(ink).reduce((a, b) => a + b, 0) >= 2 * par || ((tilt || burrows) && !Object.keys(ink).length), name);
});

test('the database gives every run the same score as the game', async () => {
  for (const on of levels) {
    const runs = Array.from({ length: 80 }, (_, i) => ({ used: (i * 7919) % 40000, seconds: ((i * 613) % 7000) / 60 }));
    const answers = await env.DB.batch(
      runs.map(({ used, seconds }) =>
        env.DB.prepare(`SELECT ${scoreSql('r', on)} AS total FROM (SELECT CAST(?1 AS INTEGER) AS used, ?2 AS seconds) r`).bind(used, seconds)),
    );
    assert.deepEqual(answers.map(({ results }) => results[0].total), runs.map((run) => scoreOf(run, on).total), on.name);
  }
});

test('a quick run beats one with a little less ink', async () => {
  await post('Ann', makeRun(3000, { frames: 900 }));
  assert.equal((await post('Bob', makeRun(3500, { frames: 300 }))).you.rank, 1);
  // The clock may be longer than what the replay shows, because long waits are cut.
  assert.equal((await post('Cat', makeRun(3500, { frames: 299, clock: 300 }))).you.rank, 2);
  assert.equal((await post('Ann', makeRun(3000, { frames: 240 }))).you.rank, 1);
});

test('the clock runs on while the game stands still, so it can be longer than the steps', async () => {
  const run = { ...makeRun(3000), clock: 900 };
  assert.equal((await post('Ann', run)).you.seconds, 15);
});

test('less ink ranks higher, and equal runs keep the order they came in', async () => {
  await post('Ann', makeRun(3000));
  await post('Bob', makeRun(2000));
  const { you } = await post('Cat', makeRun(3000, { frames: 299, clock: 300 }));
  assert.equal(you.rank, 3);
  const { runs, you: ann } = await read('Ann');
  assert.deepEqual(runs.map(({ name, used, mine }) => [name, used, mine]), [
    ['Bob', 2000, false],
    ['Ann', 3000, true],
    ['Cat', 3000, false],
  ]);
  assert.equal(ann.rank, 2);
  assert.equal(runs[0].seconds, 5);
});

test('a player has one place, which only a better run changes', async () => {
  assert.equal((await post('Ann', makeRun(3000))).improved, true);
  assert.equal((await post('Ann', makeRun(4000))).improved, false);
  assert.equal((await post('Ann', makeRun(2500))).improved, true);
  const { runs } = await read();
  assert.deepEqual(runs.map(({ used }) => used), [2500]);
});

test('a run can be fetched and is the one that was sent', async () => {
  const replay = await text(makeRun());
  const { you } = await post('Ann', replay);
  assert.equal(you.rank, 1);
  const run = await ask(`/runs/${you.id}`);
  assert.equal(run.replay, replay);
  assert.equal(run.name, 'Ann');
  assert.equal((await ask('/runs/nothing')).status, 404);
});

test('someone else\'s replay can\'t be sent again', async () => {
  const replay = await text(makeRun());
  await post('Ann', replay);
  assert.equal((await post('Bob', replay)).error, 'copied-run');
  assert.equal((await post('Ann', replay)).improved, false);
});

test('the score comes from the replay, and broken or impossible ones are refused', async () => {
  assert.equal((await post('Ann', makeRun(9000), { used: 1, share: 1 })).you.used, 9000);
  const change = (edit) => {
    const run = structuredClone(makeRun());
    edit(run);
    return run;
  };
  const fakes = {
    'ink that was not paid for': change((run) => (run.lines[0].spent = 100)),
    'negative ink': change((run) => run.pours.push({ at: 1, body: -1, part: 0, ink: 'black', brush: 'pen', blots: [], spent: -500 })),
    'a share that is not what was used': change((run) => (run.share = 1)),
    'more ink than there is': change((run) => (run.lines[0].spent = 15000)),
    'no clock': change((run) => delete run.clock),
    'a clock that is too fast': change((run) => (run.clock = 100)),
    'a clock that ran for days': change((run) => (run.clock = 1e7)),
    'unknown ink': change((run) => (run.lines[0].ink = 'gold')),
    'never reaching the exit': change((run) => (run.exit = 100)),
    'starting elsewhere': change((run) => (run.player.x[0] = 2500)),
    'jumping through space': change((run) => run.player.x.fill(3000, 150)),
    'no movement': change((run) => run.player.x.fill(200)),
  };
  for (const [what, run] of Object.entries(fakes)) {
    assert.throws(() => checkRun(run, level), undefined, what);
    assert.equal((await post('Bob', run)).error, 'bad-run', what);
  }
  assert.equal((await post('Bob', 'not base64!')).error, 'bad-run');
  assert.equal((await post('Bob', '')).error, 'bad-run');
  assert.equal((await post('Bob', 'A'.repeat(100_000))).error, 'too-big');
});

test('a hidden player is gone for everyone but themselves', async () => {
  await post('Ann', makeRun(3000));
  await post('Cheat', makeRun(1000));
  await env.DB.prepare(`UPDATE players SET hidden = 1 WHERE name = 'Cheat'`).run();
  const { runs, you } = await read('Ann');
  assert.deepEqual(runs.map(({ name }) => name), ['Ann']);
  assert.equal(you.rank, 1);
  assert.equal((await read('Cheat')).runs.length, 2);
});

test('the board shows 100 runs, and the lowest of very many are dropped', async () => {
  const add = [];
  for (let i = 0; i < 305; i++) {
    add.push(env.DB.prepare('INSERT INTO players (id, key_hash, name) VALUES (?1, ?2, ?3)').bind(i + 1, `h${i}`, `P${i}`));
    add.push(
      env.DB.prepare('INSERT INTO runs VALUES (?1, ?2, ?3, ?4, 9, 1, ?1, ?1)').bind(`r${i}`, board, i + 1, 5000 + i * 40),
    );
  }
  await env.DB.batch(add);
  const { you } = await post('Ann', makeRun(9000, { frames: 540 }));
  assert.equal(you.rank, 102);
  const { runs, you: ann } = await read('Ann');
  assert.equal(runs.length, 100);
  assert.equal(ann.rank, 102);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM runs').first()).n, 300);
});

test('names can be changed, and rude or empty ones are refused', async () => {
  await post('Ann', makeRun());
  assert.equal((await ask('/name', { name: '  Ink   Queen ', key: keyOf('Ann') })).name, 'Ink Queen');
  assert.equal((await read()).runs[0].name, 'Ink Queen');
  for (const name of ['', '   ', '...', 'x'.repeat(17), '<b>hi</b>', 'fuck', 'F.u.c.k', 'sh1t', undefined]) {
    assert.equal((await ask('/name', { name, key: keyOf('Ann') })).error, 'bad-name', String(name));
  }
  for (const name of ['Zoë', 'Scunthorpe', 'Mr. Bass', 'class of 26', "O'Neil"]) {
    assert.equal(checkName(name), name);
  }
});

test('only the game\'s own pages may use the server, a limited number of times', async () => {
  assert.equal((await read()).headers.get('Access-Control-Allow-Origin'), HOME);
  const other = await worker.fetch(new Request('https://scores.test/', { headers: { Origin: 'https://evil.test' } }), env);
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), null);
  const busy = { LIMIT: { limit: async () => ({ success: false }) } };
  assert.equal((await ask('/name', { name: 'Ann', key: keyOf('Ann') }, busy)).status, 429);
});

test('a page from before an update is told so', async () => {
  assert.equal((await post('Ann', makeRun(), { board: 'first-stroke.00000000' })).error, 'old-level');
  const older = makeRun();
  older.level = { ...older.level, ink: { black: 99 } };
  assert.equal((await post('Ann', older)).error, 'old-level');
});

test('changing the ink or time keeps the board, and changing the layout starts a new one', () => {
  assert.equal(new Set(levels.map(boardOf)).size, levels.length);
  const more = { ...level, ink: { black: 25 }, par: 9, time: 99, hint: 'New', clouds: [] };
  assert.equal(boardOf(more), board);
  assert.equal(shareLeft(5000, more), 0.8);
  assert.notEqual(boardOf({ ...level, exit: { x: 29, y: 0 } }), board);
  const glued = level.solids.map((solid) => ({ ...solid, superglue: true }));
  assert.equal(boardOf({ ...level, solids: glued }), board, 'gluing a wall changes nothing without correction fluid');
});

test('runs from before time counted stay on the board, and a better score replaces them', async () => {
  await post('Ann', makeRun(9000));
  await env.DB.prepare('UPDATE runs SET used = ?1, seconds = ?2').bind(2000, 40).run();
  assert.equal((await read('Ann')).you.used, 2000);
  assert.equal((await post('Ann', makeRun(17000))).improved, false);
  assert.equal((await post('Ann', makeRun(3000))).improved, true);
});

test('scores and times are easy to read', () => {
  assert.equal(units(0), '0.0');
  assert.equal(units(12340), '12.3');
  assert.equal(clock(65.25), '1:05.3');
  assert.equal(clock(9), '0:09.0');
});

test('glue counts as ink, and only in a level that has some', () => {
  const on = { ...level, ink: { ...level.ink, glue: 6 } };
  const run = makeRun(3000, { on });
  run.paints = [{ at: 1, until: 9, ink: 'glue', width: 56, points: [0, 0, 100, 0], spent: 3000 }, { at: 2, until: 9, ink: 'glue', width: 56, points: [50, 0], spent: 1000, over: true }];
  run.share = shareLeft(7000, on);
  assert.equal(checkRun(run, on).used, 7000);
  const [patch, more] = run.paints;
  assert.throws(() => checkRun({ ...run, paints: [patch, { ...more, points: [300, 0] }] }, on), /more glue/);
  assert.throws(() => checkRun(run, level), /paint/);
  assert.throws(() => checkRun({ ...run, paints: [{ ...run.paints[0], ink: 'black' }] }, on), /paint/);
  assert.throws(() => checkRun({ ...run, paints: [{ ...run.paints[0], spent: 1000 }, more] }, on), /patch|share/);
});

test('what a player wore stays with their run, and is worth nothing', async () => {
  const run = makeRun();
  const dressed = { ...run, look: { hat: 'crown', shoes: 'from a later version' } };
  assert.deepEqual(checkRun(dressed, level), checkRun(run, level));
  const { you } = await post('Ada', dressed);
  const saved = await ask(`/runs/${you.id}`);
  assert.deepEqual((await decode(toBytes(saved.replay))).look, dressed.look);
});
