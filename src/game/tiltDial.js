import './tiltDial.css';

const SHEET = '<svg viewBox="0 0 60 60" aria-hidden="true"><path class="sheet" d="M11 17L49 16.5 49.5 43 11.5 43.5Z"/><path class="rule" d="M17 24.5H43M17 30.5H43M17 36.5H35"/></svg>';

/**
 * Shows how far the page is tipped, in the corner of the game, and which keys tip it. The keys on it
 * can be held with the mouse. In a level where tipping is optional, a click on the sheet turns it on or off.
 */
export class TiltDial {
  /** Which way a key on it is held: -1, 0 or 1. */
  held = 0;
  #shown = 0;
  #release = () => (this.held = 0);

  constructor(tilt, stage) {
    this.tilt = tilt;
    this.root = document.createElement('div');
    this.root.className = 'tilt-dial';
    this.sheet = this.#button(SHEET, 'sheet-switch');
    this.name = document.createElement('span');
    this.sheet.append(this.name);
    this.keys = [[-1, 'Q', 'left'], [1, 'E', 'right']].map(([way, key, side]) => {
      const el = this.#button(`<kbd>${key}</kbd>`, 'tip');
      el.title = `Hold ${key} to tip the page to the ${side}`;
      el.setAttribute('aria-label', el.title);
      el.addEventListener('pointerdown', () => (this.held = way));
      return el;
    });
    if (tilt.isOptional) this.sheet.addEventListener('click', () => (tilt.isOn = !tilt.isOn) || this.#release());
    else this.sheet.disabled = true;
    this.root.append(this.keys[0], this.sheet, this.keys[1]);
    stage.append(this.root);
    window.addEventListener('pointerup', this.#release);
    window.addEventListener('pointercancel', this.#release);
    window.addEventListener('blur', this.#release);
  }

  #button(html, name) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = name;
    el.innerHTML = html;
    // Keep keyboard focus on the game, so Space still jumps.
    el.addEventListener('pointerdown', (e) => e.preventDefault());
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  }

  /** Call once per drawn frame. */
  show() {
    const { isOn, isOptional, angle } = this.tilt;
    if (this.isOn !== isOn) {
      this.isOn = isOn;
      this.root.classList.toggle('off', !isOn);
      for (const key of this.keys) key.disabled = !isOn;
      this.name.textContent = isOn ? 'Tilt' : 'Tilt off';
      if (isOptional) {
        this.sheet.title = isOn ? 'Tipping the page is on. Click to turn it off' : 'Click to be able to tip the page';
        this.sheet.setAttribute('aria-pressed', String(isOn));
      }
    }
    if (angle === this.#shown) return;
    this.#shown = angle;
    this.sheet.firstElementChild.style.rotate = `${angle}rad`;
  }

  dispose() {
    this.root.remove();
    window.removeEventListener('pointerup', this.#release);
    window.removeEventListener('pointercancel', this.#release);
    window.removeEventListener('blur', this.#release);
  }
}
