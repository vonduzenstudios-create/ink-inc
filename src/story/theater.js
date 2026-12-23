import '@fontsource/caveat/latin-700.css';
import { page } from '../art/page.js';
import { emit } from '../core/events.js';
import './theater.css';

const SKIPS = new Set(['Escape', 'Enter', 'Space']);
const DEAF = 0.5; // seconds until a scene can be skipped, so that the press that started it doesn't
const UNVEIL = 0.35; // seconds in which the blank page over the game fades

/**
 * Shows scenes that aren't part of a level, such as the opening and the start menu, in the whole
 * window. The game holds still meanwhile, with its clock, and hears no keys.
 *
 * A scene is an object with:
 *   root      a THREE.Scene
 *   camera    a camera, whose shape is kept up with the window's here
 *   update    (t, dt) => {}, called for every drawn frame with the seconds since it began
 *   seconds   how long it takes. Without it, it goes on until close() or the next scene
 *   captions  [{ at, until, text }], for what is said and for sounds that matter
 *   cues      [{ at, sound }], sounds of src/sound/sounds.js with their gain and rate. Or do() to call something
 *   hums      () => ({ name: { gain, rate } }), the loops that sound now
 *   hush      () => from 0 to 1, how far the music steps back. At 1 it is silent
 *   veil      () => from 0 to 1, how much of a blank page covers it
 *   canSkip   false to leave out Skip and its keys
 *   layer     an element to lay over the picture, such as a menu
 *   dispose   called when it is over
 */
export class Theater {
  #view;
  #sound;
  #scene = null;
  #time = 0;
  #done = null;
  #cues = [];
  #unveil = 0;
  #less = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };

  /** @param getSound gives the game's Sound */
  constructor({ view, getSound }) {
    this.#view = view;
    this.#sound = getSound;
    this.root = document.createElement('div');
    this.root.className = 'theater';
    this.root.hidden = true;
    this.root.innerHTML = '<p class="caption" role="status"></p><button type="button" class="skip">Skip</button>';
    this.caption = this.root.querySelector('.caption');
    this.skipButton = this.root.querySelector('.skip');
    this.skipButton.addEventListener('click', () => this.skip());
    this.veil = document.createElement('div');
    this.veil.className = 'theater-veil';
    view.stage.append(this.root, this.veil);
    // Before everyone else, so that the game doesn't hear the keys. Releases still reach it, so no key sticks.
    window.addEventListener('keydown', (e) => this.#onKey(e), { capture: true });
  }

  get isOn() {
    return this.#scene !== null;
  }

  /** The scene that is on, or null. */
  get scene() {
    return this.#scene;
  }

  /** True for people who asked their system for less motion. Scenes should then cut rather than move the camera. */
  get isCalm() {
    return this.#less.matches;
  }

  /**
   * Show a scene. Resolves when it is over: with true if it ran to its end, and false if it was
   * skipped or closed. The last picture stays until the next scene, or until close().
   */
  show(scene) {
    this.#end(false);
    this.#scene = scene;
    this.#time = 0;
    this.#cues = [...(scene.cues ?? [])].sort((a, b) => a.at - b.at);
    this.#unveil = 0;
    this.caption.textContent = '';
    this.skipButton.hidden = scene.canSkip === false;
    if (scene.layer) this.root.prepend(scene.layer);
    this.root.hidden = false;
    document.body.classList.add('in-theater');
    this.#view.resize();
    this.#view.show = scene;
    this.#sound()?.reset();
    page.drain.value = 0; // it is gray while the player plans, and the game brings that back by itself
    const over = new Promise((resolve) => (this.#done = resolve));
    this.render(0);
    return over;
  }

  /** Show a scene and go back to the game when it is over. */
  async play(scene) {
    const ended = await this.show(scene);
    if (this.#scene === scene) this.close();
    return ended;
  }

  skip() {
    if (!this.#scene || this.#scene.canSkip === false) return;
    emit('sound', { name: 'page' });
    this.#over(false);
  }

  /**
   * Back to the game. next() is called while the scene's last picture is still up, and can turn the
   * page to a level from it, or show another scene.
   */
  close(next = () => {}) {
    const scene = this.#scene;
    if (!scene) return;
    const veiled = Number(this.veil.style.opacity) > 0;
    this.#over(false);
    document.body.classList.remove('in-theater');
    this.root.hidden = true;
    this.#view.resize();
    next();
    if (this.#scene !== scene) return; // it has started another one
    this.#end();
    this.#view.show = null;
    if (veiled) this.#unveil = UNVEIL;
  }

  /** Call for every drawn frame. */
  render(realDt) {
    if (this.#unveil > 0) {
      this.#unveil = Math.max(0, this.#unveil - realDt);
      this.veil.style.opacity = this.#unveil / UNVEIL;
    }
    const scene = this.#scene;
    if (!scene) return;
    this.#time += realDt;
    const t = this.#time;
    const { clientWidth: w, clientHeight: h } = this.#view.stage;
    const { camera } = scene;
    if (h && camera.isPerspectiveCamera && Math.abs(camera.aspect - w / h) > 1e-4) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    scene.update(t, realDt);
    while (this.#cues.length && this.#cues[0].at <= t) {
      const { sound, do: act, gain, rate } = this.#cues.shift();
      if (sound) emit('sound', { name: sound, gain, rate });
      act?.();
    }
    const said = scene.captions?.find(({ at, until }) => t >= at && t < until)?.text ?? '';
    if (this.caption.textContent !== said) this.caption.textContent = said;
    this.veil.style.opacity = scene.veil?.() ?? 0;
    this.#sound()?.renderScene({ hums: scene.hums?.(), hush: scene.hush?.() });
    if (t >= (scene.seconds ?? Infinity)) this.#over(true);
  }

  /** Tell whoever waits for the scene that it is over. */
  #over(ended) {
    this.#done?.(ended);
    this.#done = null;
  }

  #end() {
    this.#over(false);
    const scene = this.#scene;
    this.#scene = null;
    scene?.layer?.remove();
    scene?.dispose?.();
  }

  #onKey(e) {
    // Sheets that open over a scene, such as the contents, have keys of their own.
    if (!this.#scene || e.target.closest?.('dialog')) return;
    if (e.code === 'KeyN' || e.code === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (this.#scene.onKey?.(e)) return;
    if (this.#scene.canSkip === false || !SKIPS.has(e.code) || e.repeat || this.#time < DEAF) return;
    e.preventDefault(); // or it would press a focused button as well
    this.skip();
  }
}
