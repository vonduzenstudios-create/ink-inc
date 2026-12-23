import { GRASS, STEEL, STONE } from '../art/palette.js';
import { ringsOf } from '../core/clip.js';
import { boxOf, THINGS } from './things.js';

const BLUE = '#2f6fd8';
const RED = '#d23b2e';
const COLORS = { grass: GRASS, stone: STONE, steel: STEEL, cut: 0xd23b2e };
const hex = (color, alpha = '') => `#${color.toString(16).padStart(6, '0')}${alpha}`;
const KNOB = 9; // pixels; half the size of a handle
const ARROWS = [[1, 0], [0, -1], [-1, 0], [0, 1]]; // of the wind, on the screen

/** The pencil marks over a page that is being made: the grid, what is picked, and what is being drawn. */
export class Overlay {
  constructor(view) {
    this.view = view;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'maker-overlay';
    this.context = this.canvas.getContext('2d');
  }

  /** Where the handle of the picked thing is on the screen, or null. */
  static knobOf(thing) {
    if (!thing || !THINGS[thing.k].size) return null;
    const { right, bottom } = boxOf(thing);
    return { x: right, y: bottom };
  }

  /** The middle of each edge of the page, as far as it can be seen: { left: {x, y}, ... } in window pixels. */
  edges({ size }) {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const a = this.view.worldToScreen(size.left, size.top);
    const b = this.view.worldToScreen(size.right, size.bottom);
    const mid = (from, to, least, most) => Math.min(most - 40, Math.max(least + 40, (Math.max(from, least) + Math.min(to, most)) / 2));
    const x = mid(a.x, b.x, left, left + width);
    const y = mid(a.y, b.y, top, top + height);
    return { left: { x: a.x, y }, right: { x: b.x, y }, top: { x, y: a.y }, bottom: { x, y: b.y } };
  }

  /**
   * @param page what is shown now
   * @param picked the thing with a frame around it, or null
   * @param hovered the thing under the mouse, or null
   * @param grid whether to show the grid
   * @param shape { points, area, kind }: a line that is being drawn, and the ground that it will be
   * @param edge the edge of the page that is held or under the mouse
   */
  draw({ page, picked, hovered, grid, shape, edge }) {
    const { canvas, context: c, view } = this;
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio, 2);
    const [w, h] = [Math.round(box.width * ratio), Math.round(box.height * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    c.setTransform(ratio, 0, 0, ratio, -box.left * ratio, -box.top * ratio);
    c.clearRect(box.left, box.top, box.width, box.height);
    const at = (x, y) => view.worldToScreen(x, y);
    const { size } = page;
    const a = at(size.left, size.top);
    const b = at(size.right, size.bottom);

    // What is off the page.
    c.fillStyle = 'rgb(60 52 46 / 0.16)';
    c.beginPath();
    c.rect(box.left, box.top, box.width, box.height);
    c.rect(a.x, b.y, b.x - a.x, a.y - b.y);
    c.fill('evenodd');
    if (grid) this.#grid(a, b, box);

    c.lineWidth = 2;
    c.strokeStyle = '#14141680';
    c.setLineDash([9, 7]);
    c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    c.setLineDash([]);
    for (const [side, p] of Object.entries(this.edges(page))) this.#edge(side, p, side === edge);

    for (const thing of page.things) if (thing.k === 'wind') this.#wind(thing, thing === picked);
    if (hovered && hovered !== picked) this.#frame(hovered, { faint: true });
    if (picked) {
      this.#frame(picked, {});
      const knob = Overlay.knobOf(picked);
      if (knob) this.#knob(at(knob.x, knob.y));
    }
    if (shape) this.#shape(shape);
  }

  #grid(a, b, box) {
    const { context: c, view } = this;
    const step = view.pixelsPerMetre;
    if (step < 9) return;
    c.fillStyle = '#2f6fd855';
    for (let x = a.x; x < b.x; x += step) {
      if (x < box.left || x > box.right) continue;
      for (let y = a.y; y < b.y; y += step) if (y > box.top && y < box.bottom) c.fillRect(x - 1, y - 1, 2.5, 2.5);
    }
  }

  #edge(side, { x, y }, isHeld) {
    const { context: c } = this;
    const across = side === 'left' || side === 'right';
    c.save();
    c.translate(x, y);
    if (!across) c.rotate(Math.PI / 2);
    c.fillStyle = isHeld ? '#ffd23f' : '#fff';
    c.strokeStyle = '#141416';
    c.lineWidth = 2.4;
    c.beginPath();
    c.roundRect(-11, -20, 22, 40, 7);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-2.5, -5);
    c.lineTo(-7, 0);
    c.lineTo(-2.5, 5);
    c.moveTo(2.5, -5);
    c.lineTo(7, 0);
    c.lineTo(2.5, 5);
    c.stroke();
    c.restore();
  }

  #frame(thing, { faint = false }) {
    const { context: c, view } = this;
    const { left, right, bottom, top } = boxOf(thing);
    const [a, b] = [view.worldToScreen(left, top), view.worldToScreen(right, bottom)];
    c.strokeStyle = faint ? `${BLUE}88` : BLUE;
    c.lineWidth = faint ? 2 : 2.5;
    c.setLineDash(faint ? [] : [7, 5]);
    c.beginPath();
    c.roundRect(a.x - 5, a.y - 5, b.x - a.x + 10, b.y - a.y + 10, 7);
    c.stroke();
    c.setLineDash([]);
  }

  #knob({ x, y }) {
    const { context: c } = this;
    c.fillStyle = '#fff';
    c.strokeStyle = BLUE;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x + 5, y + 5, KNOB, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  /** Wind can't be seen where the page stands still, so it gets a box with arrows. */
  #wind(thing, isPicked) {
    const { context: c, view } = this;
    const { left, right, bottom, top } = boxOf(thing);
    const [a, b] = [view.worldToScreen(left, top), view.worldToScreen(right, bottom)];
    c.strokeStyle = '#6f86a6';
    c.lineWidth = 2;
    if (!isPicked) {
      c.setLineDash([3, 7]);
      c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      c.setLineDash([]);
    }
    const [dx, dy] = ARROWS[thing.way ?? 0];
    const gap = 90;
    const [nx, ny] = [Math.max(1, Math.round((b.x - a.x) / gap)), Math.max(1, Math.round((b.y - a.y) / gap))];
    c.beginPath();
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < ny; k++) {
        const [x, y] = [a.x + ((i + 0.5) * (b.x - a.x)) / nx, a.y + ((k + 0.5) * (b.y - a.y)) / ny];
        c.moveTo(x - dx * 14, y - dy * 14);
        c.lineTo(x + dx * 14, y + dy * 14);
        for (const s of [-1, 1]) {
          c.moveTo(x + dx * 14, y + dy * 14);
          c.lineTo(x + dx * 6 - dy * 7 * s, y + dy * 6 + dx * 7 * s);
        }
      }
    }
    c.stroke();
  }

  #shape({ points, area, kind }) {
    const { context: c, view } = this;
    const trace = (ring, close) => {
      ring.forEach((p, i) => {
        const { x, y } = view.worldToScreen(p.x, p.y);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      if (close) c.closePath();
    };
    c.lineJoin = c.lineCap = 'round';
    if (area) {
      c.beginPath();
      for (const ring of ringsOf(area)) trace(ring, true);
      c.fillStyle = hex(COLORS[kind], '44');
      c.fill();
      c.strokeStyle = kind === 'cut' ? RED : '#141416';
      c.lineWidth = 2.5;
      c.setLineDash([7, 6]);
      c.stroke();
      c.setLineDash([]);
    }
    if (points) {
      c.beginPath();
      trace(points);
      c.strokeStyle = hex(COLORS[kind]);
      c.lineWidth = 5;
      c.stroke();
    }
  }
}
