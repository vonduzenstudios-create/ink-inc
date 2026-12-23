import { clock } from '../scores/text.js';
import './race.css';

/** The sign in the toolbar that tells whose ghost is on the page, with a button to send it away. */
export class Sign {
  constructor({ parent, onStop }) {
    this.root = document.createElement('div');
    this.root.className = 'race-sign';
    this.root.hidden = true;
    this.root.innerHTML = `
      <span></span>
      <button type="button" title="Stop racing" aria-label="Stop racing">×</button>`;
    const button = this.root.querySelector('button');
    // Keep keyboard focus on the game, so Space still jumps.
    button.addEventListener('pointerdown', (e) => e.preventDefault());
    button.addEventListener('click', onStop);
    parent.append(this.root);
  }

  /** @param race the Race that is on, or null */
  show(race) {
    this.root.hidden = !race;
    if (!race) return;
    const span = this.root.querySelector('span');
    span.textContent = `Racing ${race.name ?? 'your own run'}, ${clock(race.finish)}`;
    span.title = span.textContent; // a long name is cut off
  }
}

/** How a race ended, for the report. */
export function resultOf({ name, finish }, seconds) {
  const gap = Math.round(finish * 10) - Math.round(seconds * 10);
  const time = `${(Math.abs(gap) / 10).toFixed(1)} s`;
  if (!gap) return `A dead heat with ${name ?? 'your own run'}!`;
  if (gap > 0) return `You beat ${name ?? 'your own run'} by ${time}!`;
  return `${name ?? 'Your ghost'} was ${time} faster`;
}
