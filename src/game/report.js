import { clock, percent, points } from '../scores/text.js';
import { showGrade } from '../visuals/grade.js';
import './game.css';

/** What is written on the page at the end of a level, with the grade and what to do next. */
export class Report {
  #writing = null;

  /** @param stage the part of the page that it covers */
  constructor({ stage, onRetry, onNext, onWatch }) {
    this.root = document.createElement('div');
    this.root.className = 'report';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="card" role="dialog" aria-label="Level complete">
        <div class="grade"></div>
        <table>
          <tr><th scope="row">Ink left</th><td class="ink"></td><td class="ink-points"></td></tr>
          <tr><th scope="row">Time</th><td class="time"></td><td class="time-points"></td></tr>
          <tr class="sum"><th scope="row">Score</th><td></td><td class="total"></td></tr>
        </table>
        <p class="race"></p>
        <p class="best"></p>
        <div class="earned"></div>
        <div class="buttons">
          <button type="button" class="retry">Try again <kbd>R</kbd></button>
          <button type="button" class="watch">Watch</button>
          <button type="button" class="next">Next page <kbd>Enter</kbd></button>
        </div>
        <div class="scores"></div>
      </div>`;
    this.part = (name) => this.root.querySelector(`.${name}`);
    this.part('retry').addEventListener('click', onRetry);
    this.part('watch').addEventListener('click', onWatch);
    this.part('next').addEventListener('click', onNext);
    stage.append(this.root);
  }

  get isOpen() {
    return !this.root.hidden;
  }

  show({ grade, note, score, share, seconds, best, isRecord, race, hasNext, hasReplay = true }) {
    this.#writing?.remove();
    this.#writing = showGrade({ grade, note, parent: this.part('grade') });
    const write = (name, text) => (this.part(name).textContent = text);
    write('ink', percent(share));
    write('ink-points', points(score.ink));
    write('time', clock(seconds));
    write('time-points', points(score.time));
    write('total', points(score.total));
    write('best', isRecord ? 'Your best run yet' : `Your best: ${points(best)}`);
    write('race', race);
    this.part('race').hidden = !race;
    this.part('next').hidden = !hasNext;
    this.part('watch').hidden = !hasReplay;
    this.root.hidden = false;
  }

  hide() {
    this.root.hidden = true;
    this.#writing?.remove();
    this.#writing = null;
  }
}
