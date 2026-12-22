import './game.css';
import { clock } from '../scores/text.js';
import { gradeFor } from './grade.js';

/** Level name and hint at the top of the screen, and a tab for each page. */
export class Header {
  constructor({ levels, progress, onPick, onUndo, onRestart, onBoard = null }) {
    this.levels = levels;
    this.progress = progress;
    this.title = document.createElement('div');
    this.title.className = 'level-title';
    this.title.innerHTML = '<h1></h1><p></p>';
    this.pages = document.createElement('nav');
    this.pages.className = 'pages';
    this.pages.setAttribute('aria-label', 'Levels');

    this.tabs = levels.map((level, i) => this.#button(level.name, () => onPick(i)));
    const restart = this.#button('Start this page over (R)', onRestart);
    restart.className = 'restart';
    restart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.2-5.1M4.5 4v4.5H9"/></svg>';
    this.undo = this.#button('Undo your last pencil sketch, while the pencil is in hand (Ctrl+Z)', onUndo);
    this.undo.className = 'undo';
    this.undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 4.5L4 9l4.5 4.5M4.5 9H14a5 5 0 0 1 0 10H8.5"/></svg>';
    this.pages.append(...this.tabs, this.undo, restart);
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
    document.body.append(this.title, this.pages, this.time);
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

  /** @param seconds on the level's clock, or null for no clock */
  showTime(seconds) {
    const text = seconds === null ? '' : clock(seconds);
    if (this.time.textContent !== text) this.time.textContent = text;
  }

  /** @param canUndo whether there is anything to undo now */
  showUndo(canUndo) {
    if (this.undo.disabled === canUndo) this.undo.disabled = !canUndo;
  }

  show(index) {
    const level = this.levels[index];
    this.title.querySelector('h1').textContent = `${index + 1}. ${level.name}`;
    this.title.querySelector('p').textContent = level.hint;
    this.tabs.forEach((tab, i) => {
      const best = this.progress.best(this.levels[i].id);
      tab.innerHTML = `${i + 1}${best === null ? '' : `<b>${gradeFor(best).grade}</b>`}`;
      if (i === index) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
  }
}
