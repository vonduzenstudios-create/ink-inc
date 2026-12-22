import './hud.css';
import { BRUSHES, INKS, PENCIL } from './inks.js';
import { DROP } from './sketch.js';

// Outlines of what each reserve looks like. The inside empties from top to bottom.
const ICONS = {
  bottle: {
    outline: 'M17 14v6C9 23 5 28 5 35v15q0 6 6 6h26q6 0 6-6V35c0-7-4-12-12-15v-6',
    level: '#141416',
  },
  balloon: { outline: 'M21 50C12 43 5 35 5 26a19 19 0 0 1 38 0c0 9-7 17-16 24', cap: 'M24 50l-5 7h10z' },
  brush: { outline: 'M24 57C12 53 9 44 13 35 16 28 21 25 24 16 27 25 32 28 35 35 39 44 36 53 24 57', cap: 'M19 14V3h10v11z' },
  glue: { outline: 'M19 17l-3 6h-5q-3 0-3 3v26q0 4 4 4h24q4 0 4-4V26q0-3-3-3h-5l-3-6', cap: 'M21 17l1.5-13h3L27 17z', capColor: '#f08a3c' },
  whiteout: { outline: 'M13 26v-4h22v4q6 2 6 9v16q0 4-4 4H11q-4 0-4-4V35q0-7 6-9', level: '#dfe4ec', cap: 'M16 22l2-17h12l2 17z' },
  pencil: { outline: 'M14 14v28l10 14 10-14V14', level: '#f0b93a' },
};

const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

const EXPLAINED = 3.5; // seconds that it tells what was just picked
const NEAR = 16; // pixels around it where the pen makes it fade

/**
 * One ink bottle per reserve, a pencil and the brushes, in the corner of the screen. It only shows
 * them, with the keys that pick them. The mouse goes right through it, so the page under it can be
 * drawn on like the rest.
 */
export class InkHud {
  #told = null; // what was picked when it last told what that is
  #tellUntil = 0;

  /** @param brushes the ids of the brushes this level has */
  constructor(reserves, brushes) {
    this.reserves = reserves;
    this.root = document.createElement('div');
    this.root.className = 'ink-hud';
    this.bottles = [...Object.keys(reserves.capacity), 'pencil'].map((id, i) => {
      const tool = INKS[id] ?? PENCIL;
      const icon = ICONS[tool.icon ?? 'bottle'];
      const el = document.createElement('div');
      el.className = 'ink-tool';
      el.style.setProperty('--core', hex(tool.core));
      el.innerHTML = `
        <svg viewBox="0 0 48 60" aria-hidden="true">
          <clipPath id="ink-${id}"><path d="${icon.outline}z"/></clipPath>
          <path class="halo" d="${icon.outline}z${icon.cap ?? 'M14 4h20v10H14z'}"/>
          <g clip-path="url(#ink-${id})">
            <rect width="48" height="60" fill="#fff"/>
            <g class="level"><rect y="16" width="48" height="60" fill="${icon.level ?? hex(tool.line)}"/><path class="line" d="M0 19.5H48"/></g>
          </g>
          <path class="glass" d="${icon.outline}"/>
          ${icon.cap ? `<path class="cap" d="${icon.cap}"${icon.capColor ? ` style="fill: ${icon.capColor}"` : ''}/>` : '<rect class="cap" x="14" y="4" width="20" height="10" rx="3"/>'}
        </svg>
        <span>${id === 'pencil' ? 'free' : ''}</span><kbd>${i + 1}</kbd>`;
      this.root.append(el);
      return { id, el, level: el.querySelector('.level'), label: el.querySelector('span') };
    });

    const row = document.createElement('div');
    row.className = 'ink-brushes';
    this.brushes = brushes.map((id) => {
      const { width, cost } = BRUSHES[id];
      const el = document.createElement('div');
      el.className = 'ink-tool';
      el.innerHTML = `
        <svg viewBox="0 0 40 24" aria-hidden="true">
          <path class="halo" d="M9 15C15 5 23 19 31 9" stroke-width="${(width * 40 + 7).toFixed(1)}"/>
          <path d="M9 15C15 5 23 19 31 9" stroke-width="${(width * 40).toFixed(1)}"/>
        </svg>
        <span>${{ 0.25: '¼', 0.5: '½', 1.5: '1½' }[cost] ?? cost}×</span>`;
      row.append(el);
      return { id, el };
    });
    row.insertAdjacentHTML('afterbegin', '<kbd>Q</kbd>');
    row.insertAdjacentHTML('beforeend', '<kbd>E</kbd>');
    // With a single brush there is nothing to choose.
    if (brushes.length > 1) this.root.append(row);

    this.inkAll = document.createElement('div');
    this.inkAll.className = 'ink-all';
    this.inkAll.innerHTML = `<kbd>F</kbd>Ink all ${DROP}<span></span>`;
    this.inkAllCost = this.inkAll.querySelector('span');
    this.root.append(this.inkAll);

    this.name = document.createElement('p');
    this.name.className = 'ink-name';
    this.root.append(this.name);

    this.veil = document.createElement('div');
    this.veil.className = 'ink-veil';
    document.body.append(this.veil, this.root);
  }

  dispose() {
    this.root.remove();
    this.veil.remove();
  }

  /** Shake a bottle, because its ink can't be used like that. */
  refuse(id) {
    shake(this.bottles.find((bottle) => bottle.id === id).el);
  }

  /** Shake it, because there isn't enough ink for every sketch. */
  refuseInkAll() {
    shake(this.inkAll);
  }

  /**
   * @param planning whether time stands still, which it tells for as long as that lasts
   * @param sketched what inking every sketch would cost: { cost, enough }, or null without sketches
   * @param pen where on the screen the pen is drawing, or null
   */
  update({ selected, planning, brush, sketched, pen }) {
    this.#explain(selected, brush, planning);
    this.root.classList.toggle('faded', Boolean(pen) && this.#isNear(pen));
    this.inkAll.hidden = !sketched;
    if (sketched) {
      const text = sketched.cost.toFixed(1);
      if (this.inkAllCost.textContent !== text) this.inkAllCost.textContent = text;
      this.inkAll.classList.toggle('short', !sketched.enough);
    }
    this.veil.classList.toggle('on', planning || Boolean(pen));
    for (const { id, el } of this.brushes) el.classList.toggle('selected', id === brush);
    for (const { id, el, level, label } of this.bottles) {
      el.classList.toggle('selected', id === selected);
      if (id === 'pencil') continue;
      const left = this.reserves.left[id];
      const share = left / this.reserves.capacity[id];
      level.setAttribute('transform', `translate(0 ${((1 - share) * 41).toFixed(2)})`);
      label.textContent = left.toFixed(1);
      el.classList.toggle('low', share < 0.2);
    }
  }

  /** Tell for a moment what was just picked. */
  #explain(selected, brush, planning) {
    const now = performance.now() / 1000;
    const picked = `${selected} ${brush}`;
    if (this.#told !== null && this.#told !== picked) {
      this.name.textContent = INKS[selected]?.tool || INKS[selected]?.fillOnly || selected === 'pencil' ? (INKS[selected] ?? PENCIL).name : BRUSHES[brush].name;
      this.#tellUntil = now + EXPLAINED;
    }
    this.#told = picked;
    this.name.classList.toggle('on', planning || now < this.#tellUntil);
  }

  #isNear({ x, y }) {
    const { left, right, top, bottom } = this.root.getBoundingClientRect();
    return x > left - NEAR && x < right + NEAR && y > top - NEAR && y < bottom + NEAR;
  }
}

function shake(el) {
  el.classList.remove('refused');
  void el.offsetWidth; // restarts the animation
  el.classList.add('refused');
}
