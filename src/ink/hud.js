import './hud.css';
import { BRUSHES, BUCKET, ERASER, INKS, PENCIL } from './inks.js';
import { isPlanner } from './mouseTools.js';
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
  eraser: { outline: 'M11 27v24q0 5 5 5h16q5 0 5-5V27', level: '#f58fa8', cap: 'M9 8h30v19H9z', capColor: '#4f7fd6' },
  bucket: { outline: 'M8 20l4 32q0.5 4 5 4h14q4.5 0 5-4l4-32', level: '#141416', cap: 'M5 14h38v6H5zM9 14C10 0 38 0 39 14h-3.5C34 4.5 14 4.5 12.5 14z' },
};

const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

// A mouse with one button pressed, to tell which button holds a tool.
const MOUSE = `
  <svg class="mouse" viewBox="0 0 20 26" aria-hidden="true">
    <path class="halo" d="M2 10a8 8 0 0 1 16 0v6a8 8 0 0 1-16 0z"/>
    <path class="button left" d="M10 2v9H2v-1a8 8 0 0 1 8-8z"/>
    <path class="button right" d="M10 2v9h8v-1a8 8 0 0 0-8-8z"/>
    <path class="body" d="M2 10a8 8 0 0 1 16 0v6a8 8 0 0 1-16 0zM2 11h16M10 2v9"/>
  </svg>`;

const TOOLS = { pencil: PENCIL, eraser: ERASER, bucket: BUCKET };
const LABELS = { pencil: 'free', eraser: 'erase', bucket: 'fill' };

const PLANNING = 'Plan mode: time stands still, but the clock runs. Sketch for free, and pick a pen to go on.';
const EXPLAINED = 3.5; // seconds that it tells what was just picked
const SUGGESTED = 7; // seconds that it points out the bucket
const WELCOME = 15; // seconds that it tells a new player how to pick
const NEAR = 16; // pixels around it where the pen makes it fade

/**
 * The tools, with an ink bottle for each reserve, and the brushes, in the corner of the screen. It only shows
 * them, with the keys that pick them. The mouse goes right through it, so the page under it can be
 * drawn on like the rest.
 */
export class InkHud {
  #tellUntil = 0;

  /**
   * @param brushes the ids of the brushes this level has
   * @param tools the ids of its tools, in the order of their keys
   */
  constructor(reserves, brushes, tools) {
    this.reserves = reserves;
    this.root = document.createElement('div');
    this.root.className = 'ink-hud';
    this.root.classList.toggle('crowded', tools.length > 6);
    this.bottles = tools.map((id, i) => {
      const tool = INKS[id] ?? TOOLS[id];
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
        <span>${LABELS[id] ?? ''}</span><kbd>${i + 1}</kbd>${MOUSE}`;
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

  /** Tell which tool a mouse button was just given. */
  tellTool(id, button, brush) {
    this.#tell(`${button === 'left' ? 'Left' : 'Right'} button. ${id === 'black' ? BRUSHES[brush].name : (INKS[id] ?? TOOLS[id]).name}`);
  }

  tellBrush(id) {
    this.#tell(BRUSHES[id].name);
  }

  /** Tell a new player how to pick tools. */
  welcome() {
    this.#tell('Press a number to put that tool on the left mouse button, or Shift and a number for the right one.', WELCOME);
  }

  /** Point out the bucket to someone who tries to fill a shape with a pen. */
  suggestBucket() {
    this.refuse('bucket');
    const key = this.bottles.findIndex(({ id }) => id === 'bucket') + 1;
    this.#tell(`Pens only draw. Press Shift+${key} for a paint bucket on the right mouse button, or ${key} for the left one.`, SUGGESTED);
  }

  /**
   * @param held the tool on each mouse button: { left, right }
   * @param planning whether time stands still
   * @param sketched what inking every sketch would cost: { cost, enough }, or null without sketches
   * @param pen where on the screen the pen is drawing, or null
   */
  update({ held, planning, brush, sketched, pen }) {
    // It tells about plan mode for as long as that lasts, once it has told what was picked.
    const isTelling = performance.now() / 1000 < this.#tellUntil;
    const inPlanMode = isPlanner(held.left);
    if (inPlanMode && !isTelling) this.name.textContent = PLANNING;
    this.name.classList.toggle('on', isTelling || inPlanMode);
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
      el.classList.toggle('selected', id === held.left || id === held.right);
      el.classList.toggle('on-left', id === held.left);
      el.classList.toggle('on-right', id === held.right);
      // The bucket pours the ink of the pen.
      const ink = id === 'bucket' ? 'black' : id;
      if (!(ink in this.reserves.capacity)) continue;
      const left = this.reserves.left[ink];
      const share = left / this.reserves.capacity[ink];
      level.setAttribute('transform', `translate(0 ${((1 - share) * 41).toFixed(2)})`);
      if (id === ink) label.textContent = left.toFixed(1);
      el.classList.toggle('low', share < 0.2);
    }
  }

  #tell(text, seconds = EXPLAINED) {
    this.name.textContent = text;
    this.#tellUntil = performance.now() / 1000 + seconds;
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
