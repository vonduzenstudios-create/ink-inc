import './toolbar.css';
import { clock } from '../scores/text.js';
import { gradeFor } from './grade.js';

const STUCK_AFTER = 60_000; // milliseconds in a level before its second hint shows, if it has one

/**
 * The bar at the top of the page: the tools, the level's name and hint, a button for the table of
 * contents and the clock. It takes up room of its own, so it never covers the game (see View.stage).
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
    this.title.innerHTML = '<h1></h1><p></p>';
    this.pages = document.createElement('nav');
    this.pages.className = 'pages';
    this.pages.setAttribute('aria-label', 'This page');

    this.contents = this.#button('Contents: pick another level', onContents);
    this.contents.className = 'contents-button';
    this.contents.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h.5M9 6h11M4 12h.5M9 12h11M4 18h.5M9 18h11"/></svg><b></b>';
    const restart = this.#button('Start this page over (R)', onRestart);
    restart.className = 'restart';
    restart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M4.5 4v4.5H9"/></svg>';
    this.undo = this.#button('Undo your last pencil sketch, while the pencil is in hand (Ctrl+Z)', onUndo);
    this.undo.className = 'undo';
    this.undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 4.5L4 9l4.5 4.5M4.5 9H14a5 5 0 0 1 0 10H8.5"/></svg>';
    this.pages.append(this.contents, this.undo, restart);
    if (onCatalog) {
      const catalog = this.#button('Catalog: spend your good boy points', onCatalog);
      catalog.className = 'catalog-tab';
      catalog.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10 4.8 7 4.3 3.5 4.5v13.5c3.5-.2 6.5.3 8.5 2 2-1.7 5-2.2 8.5-2V4.5C17 4.3 14 4.8 12 6.5zM12 6.5V20"/></svg>';
      this.pages.append(catalog);
    }
    if (onBoard) {
      const board = this.#button('Top 100 for this page', onBoard);
      board.className = 'board';
      board.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5H4c0 3.5 1.5 5 4 5M16.5 5.5H20c0 3.5-1.5 5-4 5M12 14v5M8 19.5h8"/></svg>';
      this.pages.append(board);
    }
    this.time = document.createElement('div');
    this.time.className = 'level-time';
    this.time.setAttribute('role', 'timer');
    this.time.setAttribute('aria-label', 'Time');
    this.root.append(this.tools, this.title, this.time, this.pages);
    document.body.prepend(this.root);
  }

  #button(label, onClick) {
    const el = document.createElement('button');
    el.type = 'button';
    el.title = label;
    el.setAttribute('aria-label', label);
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
    if (p.textContent !== text) p.textContent = text;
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
    this.contents.querySelector('b').textContent = best === null ? '' : gradeFor(best).grade;
  }
}
