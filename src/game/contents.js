import './contents.css';
import { gradeFor } from './grade.js';

/** The notebook's table of contents: every level by chapter, with the best grade so far. */
export class Contents {
  /**
   * @param onPick called with the index of a level
   * @param getLessons gives what was explained so far (see src/unlocks/lessons.js)
   * @param onLesson called with one of those, to see it again
   * @param onMenu goes to the start menu, if there is one
   */
  constructor({ chapters, progress, onPick, getLessons = () => [], onLesson = () => {}, onMenu = null }) {
    this.getLessons = getLessons;
    this.onLesson = onLesson;
    this.progress = progress;
    this.root = document.createElement('dialog');
    this.root.className = 'contents';
    this.root.setAttribute('aria-label', 'Contents');
    this.root.innerHTML = '<header><h2>Contents</h2><button type="button" class="menu">Start menu</button><button type="button" class="close" aria-label="Close">×</button></header>';
    this.menu = this.root.querySelector('.menu');
    this.menu.hidden = !onMenu;
    this.menu.addEventListener('click', () => {
      this.root.close();
      onMenu();
    });
    this.rows = [];
    for (const { name, note, levels } of chapters) {
      const title = document.createElement('h3');
      title.textContent = name;
      if (note) {
        const words = document.createElement('small');
        words.textContent = note;
        title.append(words);
      }
      const list = document.createElement('ol');
      for (const level of levels) list.append(this.#row(level));
      this.root.append(title, list);
    }
    this.lessons = document.createElement('div');
    this.lessons.className = 'lessons';
    this.root.append(this.lessons);
    // Keys belong to the sheet while it is open. Releases still reach the game, so no key sticks.
    this.root.addEventListener('keydown', (e) => e.stopPropagation());
    this.root.addEventListener('click', ({ target }) => {
      const index = this.rows.findIndex(({ button }) => button.contains(target));
      if (index < 0 && target !== this.root && !target.closest('.close')) return;
      this.root.close();
      if (index >= 0) onPick(index);
    });
    document.body.append(this.root);
  }

  #row(level) {
    const item = document.createElement('li');
    item.innerHTML = '<button type="button"><span class="number"></span><span class="name"></span><b></b></button>';
    item.querySelector('.number').textContent = this.rows.length + 1;
    item.querySelector('.name').textContent = level.name;
    this.rows.push({ id: level.id, button: item.firstChild, grade: item.querySelector('b') });
    return item;
  }

  /** How the tools work, for each one that the player has. */
  #showLessons() {
    const lessons = this.getLessons();
    this.lessons.hidden = !lessons.length;
    this.lessons.innerHTML = '<h3>How it works</h3><ol></ol>';
    for (const lesson of lessons) {
      const item = document.createElement('li');
      item.innerHTML = '<button type="button"><span class="name"></span></button>';
      item.querySelector('.name').textContent = lesson.name;
      item.firstChild.addEventListener('click', () => {
        this.root.close();
        this.onLesson(lesson);
      });
      this.lessons.querySelector('ol').append(item);
    }
  }

  /** @param current index of the level that is open now */
  open(current) {
    this.rows.forEach(({ id, button, grade }, i) => {
      const best = this.progress.best(id);
      grade.textContent = best === null ? '' : gradeFor(best).grade;
      if (i === current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    this.#showLessons();
    this.root.showModal();
    this.rows[current]?.button.focus();
    this.rows[current]?.button.scrollIntoView({ block: 'nearest' });
  }
}
