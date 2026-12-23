import './maker.css';
import { on } from '../core/events.js';

/** Playing a page that somebody else made, from a link. */
export class Visit {
  constructor({ game, page }) {
    document.body.classList.add('own-page');
    document.title = `${page.name || 'A page'} · Show Your Work`;
    const make = document.createElement('a');
    make.className = 'maker-button';
    make.textContent = 'Make your own version';
    make.title = 'Open the level maker with a copy of this page, or start a new one';
    make.href = `${location.pathname}?make${location.hash}`;
    const home = document.createElement('a');
    home.className = 'maker-button';
    home.textContent = 'Play Show Your Work';
    home.title = 'Go to the game that this page was made for';
    home.href = location.pathname;
    const links = document.createElement('div');
    links.className = 'maker-links';
    links.append(home, make);
    game.view.stage.append(links);
    const again = make.cloneNode(true);
    again.className = '';
    game.report.part('buttons').append(again);
    game.load(0);
    if (!page.run) {
      const note = document.createElement('p');
      note.className = 'maker-note';
      note.textContent = 'Whoever made this page has not finished it yet. Can you be the first?';
      game.view.stage.append(note);
      const stop = on('finish', () => {
        note.remove();
        stop();
      });
      setTimeout(() => note.remove(), 9000);
    }
  }
}
