import { levels } from '../src/levels/index.js';
import { decode } from '../src/replay/format.js';
import { toBytes } from '../src/scores/bytes.js';
import { BOARD_SIZE, boardOf, capacityOf, MAX_REPLAY, scoreSql } from '../src/scores/rules.js';
import { checkRun, isOn } from './check.js';
import { checkName } from './names.js';

/**
 * The score server, a Cloudflare Worker with a D1 database.
 *   GET  /boards/:board?key=  the top runs, and where the player with this key stands
 *   GET  /runs/:id            the replay of a run
 *   POST /runs                {board, name, key, replay} puts a run on its board
 *   POST /name                {name, key} renames a player
 */
const ORIGINS = [/^https:\/\/vonduzenstudios-create\.github\.io$/, /^http:\/\/localhost(:\d+)?$/];
const KEPT = 300; // More than the board shows, so taking fake runs off brings real ones back.
const MAX_BODY = Math.ceil(MAX_REPLAY / 3) * 4 + 500; // as base64, with a name and a key

const boards = new Map(levels.map((level) => [boardOf(level), level]));

class Refusal extends Error {
  constructor(status, reason) {
    super(reason);
    this.status = status;
  }
}

export default {
  async fetch(request, env) {
    const headers = corsFor(request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      const { body, cache = 'no-store' } = await route(request, env);
      return Response.json(body, { headers: { ...headers, 'Cache-Control': cache } });
    } catch (error) {
      if (!(error instanceof Refusal)) console.error(error);
      const [status, reason] = error instanceof Refusal ? [error.status, error.message] : [500, 'broken'];
      return Response.json({ error: reason }, { status, headers });
    }
  },
};

function corsFor(request) {
  const origin = request.headers.get('Origin') ?? '';
  const headers = { Vary: 'Origin' };
  if (!ORIGINS.some((allowed) => allowed.test(origin))) return headers;
  return {
    ...headers,
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

async function route(request, env) {
  const { pathname, searchParams } = new URL(request.url);
  const [, kind, id, ...rest] = pathname.split('/').map(decodeURIComponent);
  const what = `${request.method} ${kind}`;
  if (rest.length) throw new Refusal(404, 'not-found');
  if (what === 'GET boards' && id) return { body: await readBoard(env.DB, id, searchParams.get('key')) };
  // A run never changes, so a browser only has to fetch it once.
  if (what === 'GET runs' && id) return { body: await readRun(env.DB, id), cache: 'public, max-age=86400' };
  if (id === undefined && (what === 'POST runs' || what === 'POST name')) {
    const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
    if (!success) throw new Refusal(429, 'too-many');
    const sent = await readBody(request);
    return { body: await (kind === 'runs' ? addRun(env.DB, sent) : rename(env.DB, sent)) };
  }
  throw new Refusal(404, 'not-found');
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new Refusal(413, 'too-big');
  try {
    const sent = JSON.parse(text);
    if (sent && typeof sent === 'object') return sent;
  } catch {
    // Refused below.
  }
  throw new Refusal(400, 'bad-request');
}

function levelOf(board) {
  const level = boards.get(board);
  // The game was updated since this page was opened.
  if (!level) throw new Refusal(409, 'old-level');
  return level;
}

/** Ranks runs: more points first, then whoever got there first. */
const better = (level) =>
  `(${scoreSql('r', level)}, -r.at, mine.id) > (${scoreSql('mine', level)}, -mine.at, r.id)`;
/** Runs that count. A player taken off the boards still sees their own, so they don't just start over. */
const SHOWN = 'r.board = ?1 AND r.used <= ?2 AND (p.hidden = 0 OR p.key_hash = ?3)';

async function readBoard(db, board, key) {
  const level = levelOf(board);
  const most = capacityOf(level) * 1000;
  const keyHash = isKey(key) ? await sha256(key) : '';
  const [top, standing] = await db.batch([
    db.prepare(
      `SELECT r.id, p.name, r.used, r.seconds, p.key_hash = ?3 AS mine
       FROM runs r JOIN players p ON p.id = r.player
       WHERE ${SHOWN} ORDER BY ${scoreSql('r', level)} DESC, r.at, r.id LIMIT ${BOARD_SIZE}`,
    ).bind(board, most, keyHash),
    standingQuery(db, level, keyHash),
  ]);
  return {
    runs: top.results.map((run) => ({ ...run, mine: Boolean(run.mine) })),
    you: standing.results[0] ?? null,
  };
}

/** The player's own run and its rank. */
function standingQuery(db, level, keyHash) {
  return db.prepare(
    `SELECT mine.id, mine.used, mine.seconds,
       1 + (SELECT COUNT(*) FROM runs r JOIN players p ON p.id = r.player WHERE ${SHOWN} AND ${better(level)}) AS rank
     FROM runs mine JOIN players me ON me.id = mine.player
     WHERE mine.board = ?1 AND mine.used <= ?2 AND me.key_hash = ?3`,
  ).bind(boardOf(level), capacityOf(level) * 1000, keyHash);
}

async function readRun(db, id) {
  const run = await db.prepare(
    `SELECT r.replay, p.name FROM runs r JOIN players p ON p.id = r.player WHERE r.id = ?1`,
  ).bind(id).first();
  if (!run) throw new Refusal(404, 'not-found');
  return run;
}

async function addRun(db, { board, name, key, replay }) {
  const level = levelOf(board);
  const { cleanName, keyHash } = await checkPlayer(name, key);
  const run = await readReplay(replay, level);
  const replayHash = await sha256(replay);
  const copy = await db.prepare(
    `SELECT p.key_hash FROM runs r JOIN players p ON p.id = r.player WHERE r.board = ?1 AND r.replay_hash = ?2`,
  ).bind(board, replayHash).first();
  if (copy && copy.key_hash !== keyHash) throw new Refusal(422, 'copied-run');

  const most = capacityOf(level) * 1000;
  const id = crypto.randomUUID();
  const results = await db.batch([
    savePlayer(db, cleanName, keyHash),
    // Keep a player's best run only. A run that no longer fits the level's ink always loses.
    db.prepare(
      `INSERT INTO runs (id, board, player, used, seconds, at, replay_hash, replay)
       SELECT ?1, ?2, id, ?3, ?4, ?5, ?6, ?7 FROM players WHERE key_hash = ?8
       ON CONFLICT (board, player) DO UPDATE SET
         id = excluded.id, used = excluded.used, seconds = excluded.seconds, at = excluded.at,
         replay_hash = excluded.replay_hash, replay = excluded.replay
       WHERE ${scoreSql('excluded', level)} > ${scoreSql('runs', level)} OR runs.used > ?9`,
    ).bind(id, board, run.used, run.seconds, Date.now(), replayHash, replay, keyHash, most),
    standingQuery(db, level, keyHash),
    db.prepare(
      `DELETE FROM runs WHERE id IN (
         SELECT r.id FROM runs r JOIN players p ON p.id = r.player
         WHERE r.board = ?1 ORDER BY p.hidden, ${scoreSql('r', level)} DESC, r.at, r.id LIMIT -1 OFFSET ${KEPT})`,
    ).bind(board),
  ]);
  const you = results[2].results[0];
  return { you, improved: you.id === id };
}

/** The score comes from the replay itself, never from a number the browser sent. */
async function readReplay(replay, level) {
  try {
    const run = await decode(toBytes(replay));
    if (!isOn(run, level)) throw new Refusal(409, 'old-level');
    return checkRun(run, level);
  } catch (error) {
    if (error instanceof Refusal) throw error;
    console.warn('refused run:', error.message);
    throw new Refusal(422, 'bad-run');
  }
}

async function rename(db, { name, key }) {
  const { cleanName, keyHash } = await checkPlayer(name, key);
  await savePlayer(db, cleanName, keyHash).run();
  return { name: cleanName };
}

async function checkPlayer(name, key) {
  const cleanName = checkName(name);
  if (!cleanName) throw new Refusal(422, 'bad-name');
  if (!isKey(key)) throw new Refusal(400, 'bad-request');
  return { cleanName, keyHash: await sha256(key) };
}

const savePlayer = (db, name, keyHash) =>
  db.prepare(
    `INSERT INTO players (name, key_hash) VALUES (?1, ?2) ON CONFLICT (key_hash) DO UPDATE SET name = excluded.name`,
  ).bind(name, keyHash);

const isKey = (key) => typeof key === 'string' && /^[\w-]{20,64}$/.test(key);

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
