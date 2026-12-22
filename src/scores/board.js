import { gradeFor } from '../game/grade.js';
import { BOARD_SIZE, boardOf, NAME_LENGTH, scoreOf, shareLeft, tidyName } from './rules.js';
import { clock, percent, points } from './text.js';

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5l13 7.5-13 7.5z"/></svg>';

const GHOST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20.5V11a7 7 0 0 1 14 0v9.5l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2z"/><circle cx="9.7" cy="11" r="1.4"/><circle cx="14.3" cy="11" r="1.4"/></svg>';

/** The sheet with the top runs of a level. Picking a run plays it back. */
export class Board {
  #asked = 0;

  /**
   * @param onWatch called with (level, run, reopen), where run is {name, replay}
   * @param onRace called with (level, run)
   */
  constructor({ client, levels, onWatch, onRace }) {
    this.client = client;
    this.levels = levels;
    this.onWatch = onWatch;
    this.onRace = onRace;
    this.root = document.createElement('dialog');
    this.root.className = 'score-board';
    this.root.innerHTML = `
      <header>
        <button type="button" class="turn" value="-1" aria-label="Previous level">‹</button>
        <h2></h2>
        <button type="button" class="turn" value="1" aria-label="Next level">›</button>
        <button type="button" class="close" aria-label="Close">×</button>
      </header>
      <p class="message" role="status"></p>
      <ol></ol>
      <footer><form><label>Playing as
        <input type="text" name="name" maxlength="${NAME_LENGTH}" autocomplete="off" spellcheck="false" required>
        </label> <button type="submit">Change name</button></form></footer>`;
    this.part = (selector) => this.root.querySelector(selector);
    // Keys belong to the sheet while it is open. Releases still reach the game, so no key sticks.
    this.root.addEventListener('keydown', (e) => e.stopPropagation());
    this.root.addEventListener('click', (e) => {
      const { classList, value } = e.target.closest('button') ?? e.target;
      if (e.target === this.root || classList.contains('close')) this.root.close();
      if (classList.contains('turn')) this.open(this.levels[this.levels.indexOf(this.level) + Number(value)]);
      if (classList.contains('watch')) this.#watch(value);
      if (classList.contains('race')) this.#race(value);
    });
    this.part('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.#rename();
    });
    document.body.append(this.root);
  }

  async open(level) {
    this.level = level;
    const index = this.levels.indexOf(level);
    this.part('h2').textContent = `${index + 1}. ${level.name}`;
    this.part('.turn[value="-1"]').disabled = index === 0;
    this.part('.turn[value="1"]').disabled = index === this.levels.length - 1;
    this.part('footer').hidden = !this.client.name;
    this.part('input').value = this.client.name ?? '';
    this.part('ol').replaceChildren();
    if (!this.root.open) this.root.showModal();
    await this.#try('Fetching the top 100…', async (isCurrent) => {
      const { runs, you } = await this.client.board(boardOf(level));
      if (!isCurrent()) return;
      this.part('ol').replaceChildren(...runs.map((run, i) => this.#row(run, i + 1)));
      if (!runs.length) this.#say('Nobody is on this board yet. Finish the page to be the first!');
      else if (you?.rank > BOARD_SIZE) this.#say(`Your best run is number ${you.rank}.`);
      else this.#say('Ink left and speed both score. Press play to watch a run, or the ghost to race it.');
    });
  }

  #row({ id, name, used, seconds, mine }, rank) {
    const { total } = scoreOf({ used, seconds }, this.level);
    const row = document.createElement('li');
    row.classList.toggle('mine', mine);
    row.innerHTML = `<span class="rank"></span><span class="name"></span><span class="share"></span>
      <span class="time"></span><span class="score"></span><b></b><button type="button" class="watch">${PLAY}</button>
      <button type="button" class="race">${GHOST}</button>`;
    const write = (selector, text) => (row.querySelector(selector).textContent = text);
    write('.rank', rank);
    write('.name', name);
    write('.time', clock(seconds));
    write('.share', percent(shareLeft(used, this.level)));
    write('.score', points(total));
    write('b', gradeFor(total).grade);
    const watch = row.querySelector('.watch');
    watch.value = id;
    watch.title = `Watch ${name}’s run`;
    watch.setAttribute('aria-label', watch.title);
    const race = row.querySelector('.race');
    race.value = id;
    race.title = mine ? 'Race your best run as a ghost' : `Race ${name}’s run as a ghost`;
    race.setAttribute('aria-label', race.title);
    return row;
  }

  #watch(id) {
    return this.#fetch(id, (level, run) => this.onWatch(level, run, () => this.open(level)));
  }

  #race(id) {
    return this.#fetch(id, (level, run) => this.onRace(level, run));
  }

  /** Get a run, do something with it, and make room for that. */
  #fetch(id, use) {
    const { level } = this;
    return this.#try('Fetching the run…', async (isCurrent) => {
      const run = await this.client.run(id);
      if (!isCurrent()) return;
      await use(level, run);
      this.root.close();
    });
  }

  #rename() {
    const name = tidyName(this.part('input').value);
    if (!name) return this.#say('Use letters, numbers and simple punctuation.');
    return this.#try('Changing your name…', async (isCurrent) => {
      await this.client.rename(name);
      if (isCurrent()) await this.open(this.level);
    });
  }

  /** Do something that takes a while. Only the latest thing the player asked for may show its result. */
  async #try(message, work) {
    const ask = ++this.#asked;
    const isCurrent = () => ask === this.#asked && this.root.open;
    this.#say(message);
    try {
      await work(isCurrent);
    } catch (error) {
      if (isCurrent()) this.#say(error.message);
    }
  }

  #say(text) {
    this.part('.message').textContent = text;
  }
}
