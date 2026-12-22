import { emit } from '../core/events.js';
import { DROP, DROP_AREA } from '../weather/paint.js';
import { WATER_DENSITY } from '../weather/pool.js';
import { dist } from './geometry.js';

const POUR_SPEED = 1.1; // square metres per real second while the brush rests
const STEP = DROP / 2; // metres the brush moves before it wets the page again
const WIDEST = 1.8; // metres from the brush at which a growing blob stops
// Drops are laid out like honeycomb, with just enough room that they don't press on each other.
const ACROSS = DROP * 1.16;
const UP = ACROSS * Math.sqrt(0.75);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * The watercolor brush, a tool for Drawing. Dragging it leaves a stroke of water, and holding it
 * still makes a blob that grows. The water hangs there until the brush is lifted, and then it falls.
 */
export class Watercolor {
  #stroke = null; // { at, points, drops, owed }

  /** getPaint gives the level's Paint, which the drops go into. */
  constructor({ ink, reserves, view, getPaint }) {
    this.ink = ink;
    this.reserves = reserves;
    this.view = view;
    this.getPaint = getPaint;
    this.label = document.createElement('div');
    this.label.className = 'ink-cost ink-water';
    this.label.hidden = true;
    document.body.append(this.label);
  }

  press(at) {
    if (this.#afford < 1 || this.getPaint().isInGround(at.x, at.y)) return false;
    this.#stroke = { at, points: [at], drops: [], owed: 0, tint: Math.random() };
    this.#wet(this.ink.width / 2);
    return true;
  }

  move(to) {
    const stroke = this.#stroke;
    if (!stroke) return;
    const from = stroke.at;
    const steps = Math.floor(dist(from, to) / STEP);
    for (let i = 1; i <= steps; i++) {
      const t = (i * STEP) / dist(from, to);
      const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
      // It passes lines the player drew, but not the ground.
      if (this.getPaint().isInGround(at.x, at.y)) return;
      stroke.at = at;
      stroke.points.push(at);
      this.#wet(this.ink.width / 2);
    }
  }

  hold(realDt) {
    const stroke = this.#stroke;
    if (!stroke) return;
    stroke.owed += (POUR_SPEED * realDt) / DROP_AREA;
    const count = Math.floor(stroke.owed);
    stroke.owed -= count;
    this.#wet(WIDEST, count);
    this.#showLabel();
  }

  release() {
    const stroke = this.#stroke;
    this.#stroke = null;
    this.label.hidden = true;
    this.getPaint().letGo();
    if (stroke?.drops.length) emit('paint', { ink: this.ink, points: stroke.points, drops: stroke.drops });
  }

  reset() {
    this.#stroke = null;
    this.label.hidden = true;
  }

  dispose() {
    this.label.remove();
  }

  /** How many drops there is ink for. */
  get #afford() {
    return Math.floor(this.reserves.areaLeft(this.ink) / DROP_AREA + 1e-6);
  }

  /** Fill free places around the brush, nearest first, without going through any walls. */
  #wet(radius, most = Infinity) {
    const paint = this.getPaint();
    const { at, drops, tint } = this.#stroke;
    let left = Math.min(most, this.#afford);
    const place = (col, row) => ({ x: (col + (row & 1) / 2) * ACROSS, y: row * UP });
    const row = Math.round(at.y / UP);
    const seen = new Set();
    const open = [];
    const visit = (c, r) => {
      const key = `${c},${r}`;
      if (seen.has(key)) return;
      seen.add(key);
      const p = place(c, r);
      const d = dist(p, at);
      if (d <= radius && paint.isOpen(p.x, p.y)) open.push({ c, r, p, d });
    };
    visit(Math.round(at.x / ACROSS - (row & 1) / 2), row);
    while (open.length && left > 0) {
      let nearest = 0;
      for (let i = 1; i < open.length; i++) if (open[i].d < open[nearest].d) nearest = i;
      const [{ c, r, p }] = open.splice(nearest, 1);
      for (const [dc, dr] of AROUND) visit(c + dc, r + dr);
      if (paint.isTaken(p.x, p.y)) continue;
      if (!paint.hang(p.x, p.y, tint)) return;
      this.reserves.spendOnFill(this.ink, DROP_AREA);
      drops.push(p);
      left--;
    }
  }

  /** What the water of this stroke weighs, next to the brush. */
  #showLabel() {
    const { at, drops } = this.#stroke;
    const { x, y } = this.view.worldToScreen(at.x, at.y);
    this.label.hidden = !drops.length;
    this.label.textContent = `${Math.round(drops.length * DROP_AREA * WATER_DENSITY)} kg`;
    this.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, 28px)`;
  }
}
