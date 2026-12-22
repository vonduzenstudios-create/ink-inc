import { units } from '../scores/text.js';
import './controls.css';

const SKIP = 3; // seconds that an arrow key moves
const SPEEDS = [1, 2, 0.5];
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>';

/** The bar under a replay: whose run it is, play and pause, a slider, the speed, a race against it, and a way out. */
export class Controls {
  #listeners = new AbortController();

  constructor(playback, { name, onRace, onClose }) {
    this.playback = playback;
    this.root = document.createElement('div');
    this.root.className = 'replay';
    this.root.setAttribute('role', 'group');
    this.root.setAttribute('aria-label', 'Replay');
    this.root.innerHTML = `
      <button type="button" class="play"></button>
      <span class="who"></span>
      <input type="range" min="0" step="0.01" aria-label="Time">
      <span class="used"></span>
      <button type="button" class="speed" title="Speed"></button>
      <button type="button" class="race" title="Play this page with this run as a ghost">Race</button>
      <button type="button" class="close" title="Stop watching (Esc)">Close</button>`;
    this.part = (selector) => this.root.querySelector(selector);
    this.part('.who').textContent = name;
    this.slider = this.part('input');
    this.slider.max = playback.duration;
    this.part('.play').addEventListener('click', () => playback.toggle());
    this.part('.speed').addEventListener('click', () => {
      playback.speed = SPEEDS[(SPEEDS.indexOf(playback.speed) + 1) % SPEEDS.length];
    });
    this.part('.race').hidden = !onRace;
    if (onRace) this.part('.race').addEventListener('click', onRace);
    this.part('.close').addEventListener('click', onClose);
    this.slider.addEventListener('input', () => {
      playback.playing = false;
      playback.seek(Number(this.slider.value) || 0.001);
    });
    window.addEventListener('keydown', (e) => this.#onKey(e, onClose), { signal: this.#listeners.signal });
    document.body.append(this.root);
  }

  #onKey(e, onClose) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { playback } = this;
    const act = {
      Space: () => e.repeat || playback.toggle(),
      ArrowLeft: () => playback.seek(Math.max(0.001, playback.time - SKIP)),
      ArrowRight: () => playback.seek(playback.time + SKIP),
      Escape: onClose,
    }[e.code];
    if (!act) return;
    e.preventDefault(); // or Space would also press a focused button
    act();
  }

  update() {
    const { playing, ended, speed, time, inkUsed } = this.playback;
    const label = ended ? 'Watch again' : playing ? 'Pause' : 'Play';
    const button = this.part('.play');
    if (button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = playing && !ended ? PAUSE : PLAY;
    }
    this.part('.speed').textContent = `${speed}×`;
    this.part('.used').textContent = `Ink used: ${units(inkUsed)}`;
    this.slider.value = time;
  }

  dispose() {
    this.#listeners.abort();
    this.root.remove();
  }
}
