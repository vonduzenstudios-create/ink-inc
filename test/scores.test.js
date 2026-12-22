import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import { checkRun } from '../server/check.js';
import { checkName } from '../server/names.js';
import worker from '../server/worker.js';
import { levels } from '../src/levels/index.js';
import { encode } from '../src/replay/format.js';
import { toText } from '../src/scores/bytes.js';
import { boardOf, shareLeft } from '../src/scores/rules.js';
import { clock, percent } from '../src/scores/text.js';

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
function makeRun(used = 3000, { frames = 300, on = level } = {}) {
  const { name, hint, ...layout } = on;
  const { spawn, exit } = on;
  const still = Array(frames).fill(0);
  const track = (from, to) => Array.from({ length: frames }, (_, i) => Math.round((from + ((to - from) * i) / (frames - 1)) * 100));
  const metres = (used / 1000) * 1.7;
  return {
    v: 1,
    level: layout,
    share: 1 - used / 14000,
    frames,
    ticks: frames,
    exit: frames - 1,
    player: { x: track(spawn.x, exit.x), y: track(spawn.y, exit.y + 0.8), pose: still, speed: still, ledgeX: still, ledgeY: still, climb: still, left: still, right: still },
    movers: [],
    bodies: [],
    lines: [{ at: 10, ink: 'black', brush: 'medium', until: 10, width: 18, points: [0, 0, Math.floor(metres * 100), 0], spent: used }],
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

test('less ink ranks higher, and equal runs keep the order they came in', async () => {
  await post('Ann', makeRun(3000));
  await post('Bob', makeRun(2000));
  const { you } = await post('Cat', makeRun(3000, { frames: 200 }));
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
    'negative ink': change((run) => run.pours.push({ at: 1, body: -1, part: 0, ink: 'black', brush: 'medium', blots: [], spent: -500 })),
    'a share that is not what was used': change((run) => (run.share = 1)),
    'more ink than there is': change((run) => (run.lines[0].spent = 15000)),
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
      env.DB.prepare('INSERT INTO runs VALUES (?1, ?2, ?3, ?4, 9, 1, ?1, ?1)').bind(`r${i}`, board, i + 1, 5000 + i),
    );
  }
  await env.DB.batch(add);
  const { you } = await post('Ann', makeRun(5100));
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

test('changing the ink amount keeps the board, and changing the layout starts a new one', () => {
  assert.equal(new Set(levels.map(boardOf)).size, levels.length);
  const more = { ...level, ink: { black: 20 }, hint: 'New', clouds: [] };
  assert.equal(boardOf(more), board);
  assert.equal(shareLeft(5000, more), 0.75);
  assert.notEqual(boardOf({ ...level, exit: { x: 29, y: 0 } }), board);
});

test('scores and times are easy to read', () => {
  assert.equal(percent(1), '100.0%');
  assert.equal(percent(0.99999), '99.9%');
  assert.equal(percent(0.83), '83.0%');
  assert.equal(clock(65.25), '1:05.3');
  assert.equal(clock(9), '0:09.0');
});
