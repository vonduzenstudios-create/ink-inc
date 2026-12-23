import './hud.css';
import { emit } from '../core/events.js';
import { BRUSHES, BUCKET, ERASER, INKS, PENCIL, SKETCHED_FOR } from './inks.js';
import { isPen, isPlanner, keyOf } from './mouseTools.js';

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
  fold: { outline: 'M4 18l13-8v34l-13 8zM17 10l14 8v34l-14-8zM31 18l13-8v34l-13 8', level: '#ff9db0' },
  pencil: { outline: 'M14 14v28l10 14 10-14V14', level: '#f0b93a' },
  eraser: { outline: 'M11 27v24q0 5 5 5h16q5 0 5-5V27', level: '#f58fa8', cap: 'M9 8h30v19H9z', capColor: '#4f7fd6' },
  bucket: { outline: 'M8 20l4 32q0.5 4 5 4h14q4.5 0 5-4l4-32', level: '#141416', cap: 'M5 14h38v6H5zM9 14C10 0 38 0 39 14h-3.5C34 4.5 14 4.5 12.5 14z' },
};

// The pens, in the colours of their mouse pointers. Each stands on a line as thick as it draws.
const PENS = {
  pen: { body: 'M17 2h14v25H17z', nib: 'M17 27h14l-7 14z', color: '#3b6fd4', nibColor: '#ffd23f' },
  marker: { body: 'M12 2h24v23H12z', nib: 'M15 25h18v7l-18 8z', color: '#d8475b', nibColor: '#f3c9cf' },
  fineTip: { body: 'M20 2h8v23h-8z', nib: 'M20 25h8l-3 9v8h-2v-8z', color: '#d09a55', nibColor: '#f6e3c5' },
};
const LINE_SCALE = 34; // pixels per metre of a line's width

const DROP = 'M24 6C24 6 41 27 41 39a17 17 0 0 1-34 0C7 27 24 6 24 6z';

const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

// Hangs from a tool that a mouse button holds: a mouse with that button pressed, and its name.
const HELD = ['left', 'right'].map((side) => `
  <em class="held ${side}">
    <svg viewBox="0 0 20 26" aria-hidden="true">
      <path class="button" d="${side === 'left' ? 'M10 2v9H2v-1a8 8 0 0 1 8-8z' : 'M10 2v9h8v-1a8 8 0 0 0-8-8z'}"/>
      <path class="body" d="M2 10a8 8 0 0 1 16 0v6a8 8 0 0 1-16 0zM2 11h16M10 2v9"/>
    </svg>${side}
  </em>`).join('');

const TOOLS = { pencil: PENCIL, eraser: ERASER, bucket: BUCKET };

// What tools are called under their pictures, and in a word or two what they do or cost.
const NAMES = {
  pen: 'Pen', marker: 'Marker', fineTip: 'Fine tip', bucket: 'Bucket', pencil: 'Pencil', eraser: 'Eraser',
  helium: 'Helium', glue: 'Glue', whiteout: 'White-out', watercolor: 'Water', fold: 'Fold',
};
const NOTES = { pencil: 'free', eraser: 'pencil only', bucket: 'fills' };

const SKETCH = 'Plan in pencil';
const FEW = 7; // with no more tools than this, there is room for bigger ones
const FROZEN = 'Time is stopped';

const INK_ALL = 'Ink all: turn every sketch into ink at once (F)';
const PLANNING = 'Plan mode: time stands still, but the clock runs. Sketch for free, and pick a pen to go on.';
const LEAD_KEY = 'X';
const EXPLAINED = 3.5; // seconds that it tells what was just picked
const SUGGESTED = 7; // seconds that it points out the bucket

const infoOf = (id) => BRUSHES[id] ?? INKS[id] ?? TOOLS[id];
const isSpecial = (id) => id in INKS;

/**
 * The tools of a level, in the toolbar. A left click on one puts it on the left mouse button, and a
 * right click on the right one. The pens and the bucket share one supply of ink. What there is to
 * tell about a tool goes in the place of the level's hint.
 */
export class InkHud {
  #bar;
  #message = '';
  #tellUntil = 0;
  #hovered = null;

  /**
   * @param tools the ids of the level's tools, in the order to show them
   * @param missing the ids of tools to show as left out of this level
   * @param bar the toolbar: { tools, undo, say(text) }
   * @param stage what the toolbar leaves for the game
   * @param onPick called with a tool and 'left' or 'right'
   * @param onLead called with the pen that the pencil should sketch for
   */
  constructor({ reserves, tools, missing = [], bar, stage, onPick, onLead, onInkAll }) {
    this.reserves = reserves;
    this.#bar = bar;
    const pens = tools.filter(isPen);
    this.buttons = tools.map((id) => {
      const el = this.#button(infoOf(id).name, tile(toolPicture(id), NAMES[id], NOTES[id] ?? (pens.length > 1 ? costOf(id) : isPen(id) ? 'draws' : ''), keyOf(id)) + HELD);
      el.dataset.tool = id;
      el.addEventListener('click', () => onPick(id, 'left'));
      el.addEventListener('contextmenu', () => onPick(id, 'right'));
      el.addEventListener('pointerenter', () => (this.#hovered = `${infoOf(id).name}. Left or right click to pick it.`));
      return { id, el };
    });

    // The ink that is left is a bar over everything that uses it.
    this.tank = document.createElement('div');
    this.tank.className = 'ink-tank';
    this.tank.title = 'Ink for all the pens and the paint bucket';
    this.tank.innerHTML = '<div><i></i></div><span></span>';

    this.inkAll = this.#button(INK_ALL, tile(`<svg viewBox="0 0 48 60" aria-hidden="true"><path class="glass" d="${DROP}" style="fill: #141416"/></svg>`, 'Ink all', '', 'F'));
    this.inkAll.addEventListener('click', onInkAll);
    this.inkAll.addEventListener('pointerenter', () => (this.#hovered = INK_ALL));
    this.inkAllCost = this.inkAll.querySelector('.note');

    // With only one pen there is nothing to choose.
    const leads = tools.filter(isPen);
    this.leads = leads.length < 2 ? [] : leads.map((id) => {
      const label = `Sketch for the ${SKETCHED_FOR[id].label} (${LEAD_KEY} for the next one). Each sketch keeps its own pen. Click a sketch with the pencil to change it.`;
      const el = this.#button(label, drawLead(id), 'ink-lead');
      el.addEventListener('click', () => onLead(id));
      el.addEventListener('pointerenter', () => (this.#hovered = label));
      return { id, el };
    });
    const leadBox = document.createElement('div');
    leadBox.className = 'ink-leads';
    leadBox.append(...this.leads.map(({ el }) => el));

    const elements = (which) => this.buttons.filter(({ id }) => which(id)).map(({ el }) => el);
    // Undo is only for sketches, so it is with them.
    this.sketching = group(SKETCH, [...elements((id) => id === 'pencil'), ...(this.leads.length ? [leadBox] : []), ...elements((id) => id === 'eraser'), bar.undo, this.inkAll]);
    this.sketchingTitle = this.sketching.querySelector('h2');
    // A level can come without any pens.
    const inks = tools.some(isPen) ? [group('Ink', elements((id) => isPen(id) || id === 'bucket'), this.tank), this.sketching] : [];
    bar.tools.replaceChildren(...inks);
    const special = elements(isSpecial);
    if (special.length) {
      const supplies = group('Supplies', special);
      supplies.classList.add('supplies');
      bar.tools.append(supplies);
    }
    bar.tools.classList.toggle('few', tools.length + missing.length <= FEW);
    if (missing.length) bar.tools.append(this.#leftOut(missing));

    // What shows how much is left of each reserve. The bucket pours the ink of the pens.
    this.gauges = Object.keys(reserves.capacity).map((ink) => {
      if (ink === 'black') return { ink, el: this.tank, bar: this.tank.querySelector('i'), label: this.tank.querySelector('span') };
      const el = this.#find(ink);
      return { ink, el, level: el.querySelector('.level'), label: el.querySelector('.note') };
    });

    this.veil = document.createElement('div');
    this.veil.className = 'ink-veil';
    stage.append(this.veil);
  }

  dispose() {
    this.#bar.tools.replaceChildren();
    this.#bar.say();
    this.veil.remove();
  }

  /** Shake a tool, because it can't be used like that. */
  refuse(id) {
    emit('refuse', { tool: id });
    shake(this.#find(id));
  }

  /** Shake it, because there isn't enough ink for every sketch. */
  refuseInkAll() {
    emit('refuse', { tool: null });
    shake(this.inkAll);
  }

  /** Tell which tool a mouse button was just given. */
  tellTool(id, button) {
    emit('pick', { tool: id });
    this.#tell(`${button === 'left' ? 'Left' : 'Right'} button. ${infoOf(id).name}`);
  }

  /** Tell which pen the pencil sketches for now. */
  tellLead(id) {
    emit('pick', { tool: id });
    this.#tell(`Sketching for the ${SKETCHED_FOR[id].label}. Click a sketch to change it to that. ${LEAD_KEY} picks the next pen.`);
  }

  /** Point out the bucket to someone who tries to fill a shape with a pen. */
  suggestBucket() {
    this.refuse('bucket');
    this.#tell(`Pens only draw. Right click the paint bucket up here, or press Shift+${keyOf('bucket')}, to have it on the right mouse button.`, SUGGESTED);
  }

  /**
   * @param held the tool on each mouse button: { left, right }
   * @param lead the pen that the pencil sketches for
   * @param planning whether time stands still
   * @param sketched what inking every sketch would cost: { cost, enough }, or null without sketches
   * @param drawing whether a tool is in use
   */
  update({ held, lead, planning, sketched, drawing }) {
    const isTelling = performance.now() / 1000 < this.#tellUntil;
    // It tells about plan mode for as long as that lasts, once it has told what was picked.
    this.#bar.say(this.#hovered ?? (isTelling ? this.#message : isPlanner(held.left) ? PLANNING : ''));
    if (this.inkAll.disabled !== !sketched) this.inkAll.disabled = !sketched;
    const text = sketched ? `${sketched.cost.toFixed(1)} ink` : 'sketches';
    if (this.inkAllCost.textContent !== text) this.inkAllCost.textContent = text;
    this.inkAll.classList.toggle('short', Boolean(sketched) && !sketched.enough);
    this.sketching.classList.toggle('planning', planning);
    const title = planning ? FROZEN : SKETCH;
    if (this.sketchingTitle.textContent !== title) this.sketchingTitle.textContent = title;
    this.veil.classList.toggle('on', planning || drawing);
    for (const { id, el } of this.buttons) {
      el.classList.toggle('selected', id === held.left || id === held.right);
      el.classList.toggle('on-left', id === held.left);
      el.classList.toggle('on-right', id === held.right);
    }
    for (const { id, el } of this.leads) el.classList.toggle('selected', id === lead);
    for (const { ink, el, bar, level, label } of this.gauges) {
      const left = this.reserves.left[ink];
      const isEndless = left === Infinity;
      const share = isEndless ? 1 : left / (this.reserves.capacity[ink] || 1); // a level can come without ink
      if (bar) bar.style.width = `${(share * 100).toFixed(1)}%`;
      else level.setAttribute('transform', `translate(0 ${((1 - share) * 41).toFixed(2)})`);
      const amount = isEndless ? 'no limit' : left.toFixed(INKS[ink].whole ? 0 : 1);
      if (label.textContent !== amount) label.textContent = amount;
      el.classList.toggle('low', share < 0.2);
    }
  }

  /** The tools that the player knows and can't use here, crossed out. */
  #leftOut(ids) {
    const el = group('Not here', ids.map((id) => {
      const tool = document.createElement('div');
      tool.className = 'ink-missing';
      tool.setAttribute('aria-label', NAMES[id]);
      tool.innerHTML = `${toolPicture(id)}<svg class="cross" viewBox="0 0 30 40" preserveAspectRatio="none" aria-hidden="true"><path d="M3 4C10 14 19 25 27 36M27 5C20 15 11 26 3 35"/></svg>`;
      tool.addEventListener('pointerenter', () => (this.#hovered = `${NAMES[id]}: you have to do without it on this page.`));
      tool.addEventListener('pointerleave', () => (this.#hovered = null));
      return tool;
    }));
    el.classList.add('left-out');
    return el;
  }

  #find(id) {
    return this.buttons.find((button) => button.id === id).el;
  }

  #tell(text, seconds = EXPLAINED) {
    this.#message = text;
    this.#tellUntil = performance.now() / 1000 + seconds;
  }

  #button(label, html, className = 'ink-tool') {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.setAttribute('aria-label', label);
    el.innerHTML = html;
    // Keep keyboard focus on the game, so Space still jumps.
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('pointerleave', () => (this.#hovered = null));
    return el;
  }
}

/** A picture of a tool, as it is in the toolbar. */
export function toolPicture(id) {
  if (!isPen(id)) return drawIcon(id, infoOf(id));
  const { body, nib, color, nibColor } = PENS[id];
  return `
    <svg viewBox="0 0 48 60" aria-hidden="true">
      <path class="stroke" d="M8 51C18 45 28 56 40 49" stroke-width="${(BRUSHES[id].width * LINE_SCALE).toFixed(1)}"/>
      <path class="glass" d="${nib}" style="fill: ${nibColor}"/>
      <path class="glass" d="${body}" style="fill: ${color}"/>
    </svg>`;
}

/** A bit of a sketch for a pen, a little less wide than next to the pen itself. */
function drawLead(id) {
  const width = BRUSHES[id].width * 30 + 1.5;
  const path = 'M7 10C14 5 24 13 31 7';
  return `
    <svg viewBox="0 0 38 17" aria-hidden="true">
      <path d="${path}" stroke="${hex(PENCIL.line)}" stroke-width="${width.toFixed(1)}"/>
      <path d="${path}" stroke="${hex(SKETCHED_FOR[id].tint)}" stroke-width="${(width - 2.4).toFixed(1)}"/>
    </svg>`;
}

function drawIcon(id, tool) {
  const icon = ICONS[tool.icon ?? 'bottle'];
  return `
    <svg viewBox="0 0 48 60" aria-hidden="true" style="--core: ${hex(tool.core)}">
      <clipPath id="ink-${id}"><path d="${icon.outline}z"/></clipPath>
      <g clip-path="url(#ink-${id})">
        <rect width="48" height="60" fill="#fff"/>
        <g class="level"><rect y="16" width="48" height="60" fill="${icon.level ?? hex(tool.line)}"/><path class="line" d="M0 19.5H48"/></g>
      </g>
      <path class="glass" d="${icon.outline}"/>
      ${icon.cap ? `<path class="cap" d="${icon.cap}"${icon.capColor ? ` style="fill: ${icon.capColor}"` : ''}/>` : '<rect class="cap" x="14" y="4" width="20" height="10" rx="3"/>'}
    </svg>`;
}

/** What a metre costs with a pen, next to the one that is called Pen. Other tools show what is left of their own ink. */
function costOf(id) {
  if (!isPen(id)) return '';
  const { cost } = BRUSHES[id];
  return `${cost === 0.5 ? '½' : Number(cost.toFixed(1))}× ink`;
}

/** What is on a button in the toolbar: a picture, a name, a note and a key. */
export function tile(picture, name, note, key = '') {
  return `${picture}<b>${name}</b><span class="note">${note}</span>${key && `<kbd>${key}</kbd>`}`;
}

/** A box with a title around the tools that belong together. `extra` goes next to the title. */
function group(label, elements, extra = '') {
  const el = document.createElement('section');
  el.className = 'ink-group';
  el.setAttribute('aria-label', label);
  const head = document.createElement('header');
  const title = document.createElement('h2');
  title.textContent = label;
  head.append(title, extra);
  const row = document.createElement('div');
  row.className = 'row';
  row.append(...elements);
  el.append(head, row);
  return el;
}

function shake(el) {
  el.classList.remove('refused');
  void el.offsetWidth; // restarts the animation
  el.classList.add('refused');
}
