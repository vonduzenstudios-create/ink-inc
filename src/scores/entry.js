import { BOARD_SIZE, MAX_REPLAY, NAME_LENGTH, scoreOf, tidyName } from './rules.js';
import { points } from './text.js';

/** The part of the end-of-level report that puts the run on the board. */
export class Entry {
  #run = null;

  constructor({ client, onOpen }) {
    this.client = client;
    this.root = document.createElement('div');
    this.root.className = 'score-entry';
    this.root.innerHTML = `
      <p class="standing" role="status"></p>
      <form hidden>
        <input type="text" name="name" maxlength="${NAME_LENGTH}" placeholder="Your nickname" aria-label="Nickname to show on the board"
          autocomplete="off" spellcheck="false" required>
        <button type="submit">Post run</button>
      </form>
      <button type="button" class="open">See the top ${BOARD_SIZE}</button>`;
    this.standing = this.root.querySelector('.standing');
    this.form = this.root.querySelector('form');
    // Typing a name must not also play the game.
    this.form.addEventListener('keydown', (e) => e.stopPropagation());
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = tidyName(this.form.elements.name.value);
      if (name) this.#post(name);
      else this.#say('Use letters, numbers and simple punctuation.');
    });
    this.root.querySelector('.open').addEventListener('click', () => onOpen(this.#run.level));
  }

  /** @param run {level, board, used, seconds, replay}, where replay is a promise of bytes, or of null if it got too long */
  async show(parent, run) {
    this.#run = run;
    this.form.hidden = true;
    this.#say('Checking the top 100…');
    parent.append(this.root);
    try {
      const [{ runs, you }, replay] = await Promise.all([this.client.board(run.board), run.replay]);
      if (this.#run !== run) return;
      run.bytes = replay;
      const total = (r) => scoreOf(r, run.level).total;
      const place = 1 + runs.filter((r) => total(r) >= total(run) && !r.mine).length;
      if (you && total(you) >= total(run)) this.#say(`Your best run is number ${you.rank}.`);
      else if (place > BOARD_SIZE) {
        this.#say(`To get in the top ${BOARD_SIZE}, score more than ${points(total(runs.at(-1)))}.`);
      } else if (!replay || replay.length > MAX_REPLAY) this.#say('This run took too long to go on the board. Try a quicker one.');
      else if (this.client.name) await this.#post(this.client.name);
      else {
        this.#say(`This run would be number ${place}. Post it for others to watch?`);
        this.form.hidden = false;
      }
    } catch (error) {
      if (this.#run === run) this.#say(error.message);
    }
  }

  hide() {
    this.#run = null;
    this.root.remove();
  }

  async #post(name) {
    const run = this.#run;
    const button = this.form.querySelector('button');
    button.disabled = true;
    this.#say('Posting your run…');
    try {
      const { you } = await this.client.post(run.board, run.bytes, name);
      if (this.#run !== run) return;
      this.form.hidden = true;
      this.#say(`You’re number ${you.rank}, ${name}!`);
    } catch (error) {
      if (this.#run !== run) return;
      this.#say(error.message);
      // A new name or another try may fix it.
      this.form.elements.name.value = name;
      this.form.hidden = error.reason === 'bad-run' || error.reason === 'copied-run' || error.reason === 'old-level';
    } finally {
      button.disabled = false;
    }
  }

  #say(text) {
    this.standing.textContent = text;
  }
}
