import './toolbar.css';
import { clock } from '../scores/text.js';
import { tile } from '../ink/hud.js';
import { gradeFor } from './grade.js';

const STUCK_AFTER = 60_000; // milliseconds in a level before its second hint shows, if it has one

/**
 * The bar at the top of the page: the tools, the level's name and hint, the clock, and buttons
 * for the table of contents and the rest. It takes up room of its own, so it never covers the game (see View.stage).
 */
export class Toolbar {
  #hints = [];
  #level = null;
  #since = 0; // when the player opened this level
  #message = '';

  constructor({ levels, progress, onContents, onUndo, onRestart, onCatalog = null, onBoard = null }) {
    this.levels = levels;
    this.progress = progress;
    this.root = document.createElement('header');
    this.root.className = 'toolbar';
    // A right click picks a tool, and one that just misses shouldn't open a menu.
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    /** Where the level's tools go (see InkHud). */
    this.tools = document.createElement('div');
    this.tools.className = 'tools';
    this.title = document.createElement('div');
    this.title.className = 'level-title';
    this.title.innerHTML = '<div class="heading"><h1></h1></div><p></p>';
    /** The line with the level's name, which has room for more next to it. */
    this.heading = this.title.querySelector('.heading');
    this.pages = document.createElement('nav');
    this.pages.className = 'pages';
    this.pages.setAttribute('aria-label', 'This page');

    this.contents = this.#button('Contents: pick another level', 'Levels', onContents, 'M4 6h.5M9 6h11M4 12h.5M9 12h11M4 18h.5M9 18h11');
    this.contents.className = 'contents-button';
    const restart = this.#button('Start this page over (R)', 'Restart', onRestart, 'M5 12a7 7 0 1 0 2.2-5.1M4.5 4v4.5H9');
    this.pages.append(this.contents, restart);
    if (onCatalog) {
      const catalog = this.#button('Catalog: spend your good boy points', 'Catalog', onCatalog, 'M12 6.5C10 4.8 7 4.3 3.5 4.5v13.5c3.5-.2 6.5.3 8.5 2 2-1.7 5-2.2 8.5-2V4.5C17 4.3 14 4.8 12 6.5zM12 6.5V20');
      catalog.className = 'catalog-tab';
      this.pages.append(catalog);
    }
    if (onBoard) {
      this.pages.append(this.#button('Top 100 for this page', 'Top 100', onBoard, 'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5H4c0 3.5 1.5 5 4 5M16.5 5.5H20c0 3.5-1.5 5-4 5M12 14v5M8 19.5h8'));
    }
    /** Undoes sketches, so it goes with the tools for those (see InkHud). */
    this.undo = this.#button('Undo your last pencil sketch, while the pencil is in hand (Ctrl+Z)', '', onUndo);
    this.undo.className = 'ink-tool undo';
    this.undo.innerHTML = tile('<svg class="arrow" viewBox="0 0 24 30" aria-hidden="true"><path d="M8.5 7.5L4 12l4.5 4.5M4.5 12H14a5 5 0 0 1 0 10H8.5"/></svg>', 'Undo', 'Ctrl+Z');

    this.time = document.createElement('div');
    this.time.className = 'level-time';
    this.time.setAttribute('role', 'timer');
    this.time.setAttribute('aria-label', 'Time');
    /** The best grade so far. */
    this.best = document.createElement('div');
    this.best.className = 'level-best';
    const status = document.createElement('div');
    status.className = 'status';
    const run = document.createElement('div');
    run.className = 'run';
    run.append(this.time, this.best);
    status.append(run, this.pages);
    this.root.append(this.tools, this.title, status);
    document.body.prepend(this.root);
  }

  /** @param drawing the path of its picture */
  #button(label, name, onClick, drawing = '') {
    const el = document.createElement('button');
    el.type = 'button';
    el.title = label;
    el.setAttribute('aria-label', label);
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${drawing}"/></svg><span>${name}</span>`;
    // Keep keyboard focus on the game, so Space still jumps.
    el.addEventListener('pointerdown', (e) => e.preventDefault());
    el.addEventListener('click', onClick);
    return el;
  }

  /** Say something in the place of the hint. With no text, the hint comes back. */
  say(text = '') {
    this.#message = text;
    this.#write();
  }

  #write() {
    const isStuck = performance.now() - this.#since > STUCK_AFTER;
    const text = this.#message || (isStuck ? this.#hints.at(-1) : this.#hints[0]);
    const p = this.title.querySelector('p');
    if (p.textContent !== text) {
      p.textContent = text;
      p.classList.remove('long');
      p.classList.toggle('long', p.scrollHeight > p.clientHeight + 1);
    }
    p.classList.toggle('message', Boolean(this.#message));
  }

  /** @param seconds on the level's clock, or null for no clock */
  showTime(seconds) {
    if (this.#hints.length > 1) this.#write();
    const text = seconds === null ? '' : clock(seconds);
    if (this.time.textContent !== text) this.time.textContent = text;
  }

  /** @param canUndo whether there is anything to undo now */
  showUndo(canUndo) {
    if (this.undo.disabled === canUndo) this.undo.disabled = !canUndo;
  }

  show(index) {
    const level = this.levels[index];
    this.title.querySelector('h1').textContent = this.levels.length > 1 ? `${index + 1}. ${level.name}` : level.name;
    if (level !== this.#level) this.#since = performance.now();
    this.#level = level;
    this.#hints = [level.hint].flat();
    this.#write();
    const best = this.progress.best(level.id);
    this.best.innerHTML = best === null ? '' : `Best <b>${gradeFor(best).grade}</b>`;
  }
}
