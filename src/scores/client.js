import { toBytes, toText } from './bytes.js';

const PLAYER = 'ink-inc.player';
const PATIENCE = 10_000; // milliseconds

/** What went wrong, in words for the player. */
const REASONS = {
  'bad-name': 'That name can’t be used. Try another one.',
  'bad-run': 'This run couldn’t be checked, so it can’t go on the board.',
  'copied-run': 'That exact run is already on the board.',
  'old-level': 'The game was updated. Reload the page to see its new board.',
  'too-many': 'That was a lot of runs at once. Wait a minute and try again.',
};

export class ScoreError extends Error {
  constructor(reason) {
    super(REASONS[reason] ?? 'Can’t reach the top 100 right now.');
    this.reason = reason;
  }
}

/** Talks to the score server (see server/worker.js), and remembers who the player is. */
export class ScoreClient {
  #player;

  constructor(url, storage = globalThis.localStorage) {
    this.url = url.replace(/\/$/, '');
    this.storage = storage;
    try {
      this.#player = JSON.parse(storage?.getItem(PLAYER));
    } catch {
      // Start as a new player.
    }
    // The key is a secret that shows a run is from the same browser as before. There are no accounts.
    this.#player ??= { key: crypto.randomUUID(), name: null };
  }

  /** The name the player last used on a board, or null. */
  get name() {
    return this.#player.name;
  }

  /** {runs: [{id, name, used, seconds, mine}], you: {id, used, seconds, rank} or null} */
  board(board) {
    return this.#ask(`/boards/${encodeURIComponent(board)}?key=${this.#player.key}`);
  }

  /** {name, replay}, where replay is bytes (see src/replay/format.js) */
  async run(id) {
    const { name, replay } = await this.#ask(`/runs/${id}`);
    return { name, replay: toBytes(replay) };
  }

  /** Put a run on its board. Returns {you: {rank, used, seconds}, improved}. */
  async post(board, replay, name = this.name) {
    const answer = await this.#send('/runs', { board, replay: toText(replay), name });
    this.#remember(name);
    return answer;
  }

  async rename(name) {
    const answer = await this.#send('/name', { name });
    this.#remember(answer.name);
  }

  #remember(name) {
    this.#player.name = name;
    try {
      this.storage?.setItem(PLAYER, JSON.stringify(this.#player));
    } catch {
      // Private windows can refuse to store anything. The name lasts until the tab closes.
    }
  }

  #send(path, body) {
    return this.#ask(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, key: this.#player.key }),
    });
  }

  async #ask(path, options) {
    let answer;
    let body;
    try {
      answer = await fetch(this.url + path, { ...options, signal: AbortSignal.timeout(PATIENCE) });
      body = await answer.json();
    } catch {
      throw new ScoreError('offline');
    }
    if (!answer.ok) throw new ScoreError(body.error);
    return body;
  }
}
