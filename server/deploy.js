import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { levels } from '../src/levels/index.js';
import { boardOf } from '../src/scores/rules.js';

/**
 * Publishes the score server, and creates what it needs the first time. Needs
 * CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. In GitHub Actions, the server's address
 * becomes the step's `url` output.
 */
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token, GITHUB_OUTPUT } = process.env;
if (!account && !token) {
  console.log('No Cloudflare account is set up, so the score server is left out.');
  process.exit();
}
if (!account || !token) throw new Error('Set both CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');

// GitHub hides the token in logs, so say what can be said about a wrong one.
if (!/^cf[ua]t_[\w-]+$/.test(token)) {
  console.log('::warning::CLOUDFLARE_API_TOKEN does not look like an API token. New ones start with cfut_ or cfat_.');
}

const config = JSON.parse(readFileSync(new URL('wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const [database] = config.d1_databases;

async function cloudflare(path, method = 'GET', body) {
  const answer = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const { success, result, errors } = await answer.json();
  if (success) return result;
  const why = errors.map(({ code, message }) => `${message} (${code})`).join(', ');
  throw Object.assign(new Error(`Cloudflare refused ${method} ${path}: ${why}`), { status: answer.status });
}

/** Every account has one name under workers.dev, which has to be picked once. */
async function findSubdomain() {
  try {
    const { subdomain } = await cloudflare('/workers/subdomain');
    if (subdomain) return subdomain;
  } catch (error) {
    if (error.status !== 404) throw error;
  }
  const name = `ink-inc-${randomBytes(3).toString('hex')}`;
  return (await cloudflare('/workers/subdomain', 'PUT', { subdomain: name })).subdomain;
}

async function findDatabase({ database_name: name }) {
  const found = await cloudflare(`/d1/database?name=${name}`);
  const { uuid } = found.find((db) => db.name === name) ?? (await cloudflare('/d1/database', 'POST', { name }));
  return uuid;
}

const subdomain = await findSubdomain();
database.database_id = await findDatabase(database);
const path = 'server/wrangler.deploy.json';
writeFileSync(path, JSON.stringify(config, null, 2));
const wrangler = (...args) => execFileSync('npx', ['wrangler', ...args, '-c', path], { stdio: 'inherit' });
wrangler('d1', 'migrations', 'apply', database.binding, '--remote');
wrangler('deploy');

const url = `https://${config.name}.${subdomain}.workers.dev`;
console.log(`The score server is at ${url}`);
if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `url=${url}\n`);

// A new address can take a minute to work, so give it a few tries.
for (const level of levels) {
  let answer;
  for (let tries = 0; tries < 8; tries++) {
    if (tries) await wait(10_000);
    answer = await fetch(`${url}/boards/${boardOf(level)}`)
      .then(async (r) => (r.ok ? `${(await r.json()).runs.length} runs` : `error ${r.status}`))
      .catch((error) => `no answer (${error.message})`);
    if (answer.endsWith('runs')) break;
  }
  console.log(`${answer.endsWith('runs') ? '' : '::warning::'}Board for ${level.name}: ${answer}`);
}
