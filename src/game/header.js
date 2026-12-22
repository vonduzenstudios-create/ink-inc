import './game.css';
import { gradeFor } from './grade.js';

/** Level name and hint at the top of the screen, and a tab for each page. */
export class Header {
  constructor({ levels, progress, onPick, onRestart }) {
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
    this.pages.append(...this.tabs, restart);
    document.body.append(this.title, this.pages);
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
