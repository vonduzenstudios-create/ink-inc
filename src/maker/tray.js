import { STEEL, GRASS, STONE } from '../art/palette.js';
import { picture } from './icons.js';
import { THINGS } from './things.js';

const HANDS = {
  hand: ['Move', 'Drag things to move them, or drag the empty page to look around'],
  draw: ['Draw', 'Draw the outline of some ground. It turns straight by itself. A click makes one block'],
  box: ['Box', 'Drag a box of ground'],
  cut: ['Cut', 'Draw around some ground to cut it away. A click takes away one block'],
};
const KINDS = {
  grass: ['Grass', GRASS],
  stone: ['Stone', STONE],
  steel: ['Steel, which magnets stick to', STEEL],
};
const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

export const tipOf = (tool) => (HANDS[tool] ? HANDS[tool][1] : THINGS[tool].tip);

/** Everything that can be put on the page, beside it. A tool is the id of a thing, or hand, draw, box or cut. */
export class Tray {
  /**
   * @param onPick called with a tool
   * @param onKind called with a kind of ground
   * @param onPoint called with the tool that the mouse is over, or null
   */
  constructor({ onPick, onKind, onPoint }) {
    this.root = document.createElement('nav');
    this.root.className = 'maker-tray';
    this.root.setAttribute('aria-label', 'Things to put on the page');
    this.buttons = new Map();
    const group = (name) => {
      const el = document.createElement('section');
      el.innerHTML = `<h2>${name}</h2><div></div>`;
      this.root.append(el);
      return el.lastElementChild;
    };
    const add = (parent, tool, name) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.tool = tool;
      el.innerHTML = `${picture(tool)}<span>${name}</span>`;
      el.addEventListener('click', () => onPick(tool));
      el.addEventListener('pointerenter', () => onPoint(tool));
      el.addEventListener('pointerleave', () => onPoint(null));
      parent.append(el);
      this.buttons.set(tool, el);
    };
    const ground = group('Ground');
    for (const [tool, [name]] of Object.entries(HANDS)) add(ground, tool, name);
    this.kinds = document.createElement('div');
    this.kinds.className = 'kinds';
    for (const [kind, [name, color]] of Object.entries(KINDS)) {
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.kind = kind;
      el.title = name;
      el.setAttribute('aria-label', name);
      el.style.setProperty('--kind', hex(color));
      el.addEventListener('click', () => onKind(kind));
      this.kinds.append(el);
    }
    ground.after(this.kinds);
    const groups = new Map();
    for (const [k, { name, group: title, always }] of Object.entries(THINGS)) {
      if (always) continue; // they are on every page already
      if (!groups.has(title)) groups.set(title, group(title));
      add(groups.get(title), k, name);
    }
  }

  show({ tool, kind, isFull }) {
    for (const [id, el] of this.buttons) {
      el.setAttribute('aria-pressed', String(id === tool));
      if (THINGS[id]) el.classList.toggle('full', isFull(id));
    }
    for (const el of this.kinds.children) el.setAttribute('aria-pressed', String(el.dataset.kind === kind));
  }
}
