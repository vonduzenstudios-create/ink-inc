import './game.css';

/** The card shown at the end of a level, with the grade and what to do next. */
export class Report {
  constructor({ onRetry, onNext }) {
    this.root = document.createElement('div');
    this.root.className = 'report';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="card" role="dialog" aria-label="Level complete">
        <p class="grade"></p>
        <p class="note"></p>
        <p class="ink"></p>
        <p class="best"></p>
        <div class="buttons">
          <button type="button" class="retry">Try again <kbd>R</kbd></button>
          <button type="button" class="next">Next page <kbd>Enter</kbd></button>
        </div>
      </div>`;
    this.part = (name) => this.root.querySelector(`.${name}`);
    this.part('retry').addEventListener('click', onRetry);
    this.part('next').addEventListener('click', onNext);
    document.body.append(this.root);
  }

  get isOpen() {
    return !this.root.hidden;
  }

  show({ grade, note, share, best, isRecord, hasNext }) {
    const percent = (n) => `${Math.round(n * 100)}%`;
    this.part('grade').textContent = grade;
    this.part('note').textContent = note;
    this.part('ink').textContent = `Ink left: ${percent(share)}`;
    this.part('best').textContent = isRecord ? 'Your best run yet' : `Your best: ${percent(best)}`;
    this.part('next').hidden = !hasNext;
    this.root.hidden = false;
  }

  hide() {
    this.root.hidden = true;
  }
}
