import './hud.css';
import { INKS } from './inks.js';

// Outlines of what each reserve looks like. The inside empties from top to bottom.
const ICONS = {
  bottle: {
    outline: 'M17 14v6C9 23 5 28 5 35v15q0 6 6 6h26q6 0 6-6V35c0-7-4-12-12-15v-6',
    level: '#141416',
  },
  pencil: { outline: 'M14 14v28l10 14 10-14V14', level: '#f0b93a' },
};

/** One ink bottle per reserve, in the corner of the screen. */
export class InkHud {
  constructor(reserves, onSelect) {
    this.reserves = reserves;
    this.root = document.createElement('div');
    this.root.className = 'ink-hud';
    this.bottles = Object.keys(reserves.capacity).map((id, i, all) => {
      const icon = ICONS[INKS[id].icon ?? 'bottle'];
      const el = document.createElement('button');
      el.type = 'button';
      el.title = INKS[id].name;
      el.style.setProperty('--core', `#${INKS[id].core.toString(16).padStart(6, '0')}`);
      el.innerHTML = `
        <svg viewBox="0 0 48 60" aria-hidden="true">
          <clipPath id="ink-${id}"><path d="${icon.outline}z"/></clipPath>
          <g clip-path="url(#ink-${id})">
            <rect width="48" height="60" fill="#fff"/>
            <g class="level"><rect y="16" width="48" height="60" fill="${icon.level}"/><path class="line" d="M0 19.5H48"/></g>
          </g>
          <path class="glass" d="${icon.outline}"/>
          <rect class="cap" x="14" y="4" width="20" height="10" rx="3"/>
        </svg>
        <span></span>${all.length > 1 ? `<kbd>${i + 1}</kbd>` : ''}`;
      // Keep keyboard focus on the game.
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        onSelect(id);
      });
      this.root.append(el);
      return { id, el, level: el.querySelector('.level'), label: el.querySelector('span') };
    });

    this.veil = document.createElement('div');
    this.veil.className = 'ink-veil';
    document.body.append(this.veil, this.root);
  }

  dispose() {
    this.root.remove();
    this.veil.remove();
  }

  update(selected, drawing) {
    this.veil.classList.toggle('on', drawing);
    for (const { id, el, level, label } of this.bottles) {
      const left = this.reserves.left[id];
      const share = left / this.reserves.capacity[id];
      level.setAttribute('transform', `translate(0 ${((1 - share) * 41).toFixed(2)})`);
      label.textContent = left.toFixed(1);
      el.classList.toggle('selected', id === selected);
      el.classList.toggle('low', share < 0.2);
    }
  }
}
