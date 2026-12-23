import '@fontsource/caveat/latin-700.css';
import { toolPicture } from '../ink/hud.js';
import { keyOf } from '../ink/mouseTools.js';
import './lessonCard.css';
import { Pace } from './pace.js';

const KEYS_ONLY = '<kbd>Q</kbd><kbd>E</kbd>';
const PICTURES = {
  tilt: '<svg viewBox="0 0 48 60" aria-hidden="true"><path class="glass" d="M7 24l31-9 5 19-31 9z" style="fill: #fff"/><path class="glass" d="M8 52a24 24 0 0 0 30-2M31 47l8 2-1 8" style="fill: none"/></svg>',
  fire: '<svg viewBox="0 0 48 60" aria-hidden="true"><path class="glass" d="M24 56C12 56 7 47 10 38c2-6 6-8 6-15 4 2 6 5 6 9 4-6 5-13 2-22 9 5 17 16 17 28 0 11-7 18-17 18z" style="fill: #f2a032"/><path class="glass" d="M24 56c-6 0-9-5-7-10 1-3 4-5 5-9 5 4 9 7 9 12 0 4-3 7-7 7z" style="fill: #ffe27a"/></svg>',
};

/**
 * What stands under a demonstration: the tool, a text for each step, and the way on to the level.
 * It takes the place of the bar under a replay (see replay/controls.js), so it has the same
 * update() and dispose().
 */
export class LessonCard {
  #listeners = new AbortController();
  #last = performance.now();

  /**
   * @param isReady whether the page has been drawn in. Until then the picture waits
   * @param onClose called when the player has seen enough
   */
  constructor(playback, { lesson, stage, isReady, onClose }) {
    const { id, tool = false, name, steps, demo } = lesson;
    this.playback = playback;
    this.close = onClose;
    this.isReady = isReady;
    playback.playing = false;
    this.steps = steps;
    this.pace = new Pace(demo.at, steps, playback.duration);
    this.root = document.createElement('section');
    this.root.className = 'lesson';
    this.root.setAttribute('aria-label', `How it works: ${name}`);
    this.root.innerHTML = `
      <div class="what">${tool ? toolPicture(id) : PICTURES[id]}<div class="keys">${tool ? `<kbd>${keyOf(id)}</kbd>` : id === 'tilt' ? KEYS_ONLY : ''}</div></div>
      <div class="words"><h2></h2><p role="status"></p></div>
      <nav></nav>
      <button type="button" class="go">Try it</button>`;
    this.root.querySelector('h2').textContent = name;
    this.text = this.root.querySelector('p');
    this.dots = steps.map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', `Step ${i + 1} of ${steps.length}`);
      dot.addEventListener('click', () => this.#go(i));
      this.root.querySelector('nav').append(dot);
      return dot;
    });
    this.root.querySelector('.go').addEventListener('click', onClose);
    window.addEventListener('keydown', (e) => this.#onKey(e, onClose), { signal: this.#listeners.signal });
    stage.append(this.root);
    this.#write();
  }

  #go(step) {
    this.playback.playing = true;
    // At 0 it would start with an empty page that is drawn in.
    this.playback.seek(this.pace.go(step) || 0.001);
    this.#write();
  }

  #onKey(e, onClose) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('dialog')) return;
    const act = {
      Enter: onClose,
      Escape: onClose,
      ArrowLeft: () => this.#go(this.pace.step - 1),
      ArrowRight: () => this.#go(this.pace.step + 1),
    }[e.code];
    if (!act) return;
    e.preventDefault(); // or Enter would also press a focused button
    act();
  }

  /** Call for each drawn frame. */
  update() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.#last) / 1000);
    this.#last = now;
    if (!this.isReady()) return;
    const { wait, seek } = this.pace.update(this.playback.time, dt);
    this.playback.playing = !wait;
    if (seek !== undefined) this.playback.seek(seek || 0.001);
    this.#write();
  }

  #write() {
    const { step } = this.pace;
    if (this.text.textContent !== this.steps[step]) this.text.textContent = this.steps[step];
    this.dots.forEach((dot, i) => (i === step ? dot.setAttribute('aria-current', 'step') : dot.removeAttribute('aria-current')));
  }

  dispose() {
    this.#listeners.abort();
    this.root.remove();
  }
}
