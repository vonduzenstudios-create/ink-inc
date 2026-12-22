import { combineMass, containsPoint, dist, lineMass, pathLength, signedArea } from './geometry.js';

const CELLS = 500; // how finely the inside is divided up
export const MAX_BLOTS = 8;

/**
 * Ink poured into a closed shape. It spreads from wherever it is poured, so a
 * half-filled shape is heavier on the inked side.
 */
export class Fill {
  /** The ink inside, or null while it is empty. A shape holds only one kind. */
  ink = null;
  /** Round patches of ink, {x, y, r}. A place is inked if any of them covers it. */
  blots = [];

  /** @param points the closed outline
   *  @param width how thick the outline is */
  constructor(points, width) {
    this.rim = lineMass(points, width, true);
    const rimInside = (pathLength([...points, points[0]]) * width) / 2;
    this.area = Math.max(0, signedArea(points) - rimInside);
    this.empty = gridInside(points);
    this.inked = [];
    this.total = this.empty.length;
    this.owed = 0; // ink that doesn't add up to a whole cell yet
  }

  /** Share of the inside that is inked, from 0 to 1. */
  get share() {
    return this.total ? this.inked.length / this.total : 1;
  }

  /** True if some of this ink still fits in. */
  takes(ink) {
    return this.share < 1 && (!this.ink || this.ink.id === ink.id);
  }

  /** Square metres that are still empty. */
  get areaLeft() {
    return Math.max(0, this.area * (1 - this.share) - this.owed);
  }

  /** Move along with the outline. `to` maps an old place to the new one. */
  move(to) {
    this.rim.centre = to(this.rim.centre);
    this.empty = this.empty.map(to);
    this.inked = this.inked.map(to);
    for (const blot of this.blots) Object.assign(blot, to(blot));
  }

  /** Choose which ink comes in, and where. */
  pourAt(point, ink) {
    this.ink ??= ink;
    this.source = this.blots.find((b) => dist(b, point) < 0.05);
    if (!this.source && this.blots.length < MAX_BLOTS) {
      this.source = { x: point.x, y: point.y, r: 0 };
      this.blots.push(this.source);
    }
    this.source ??= this.blots.reduce((a, b) => (dist(b, point) < dist(a, point) ? b : a));
    // Nearest last, so cells can be popped off the end.
    this.empty.sort((a, b) => dist(b, this.source) - dist(a, this.source));
  }

  /** Ink this many more square metres. */
  pour(area) {
    this.owed += area;
    const cellArea = this.area / this.total;
    while (this.empty.length && this.owed >= cellArea * 0.999) {
      this.owed -= cellArea;
      const cell = this.empty.pop();
      this.inked.push(cell);
      this.source.r = Math.max(this.source.r, dist(cell, this.source));
    }
    // Reach right into the corners once full.
    if (!this.empty.length) this.source.r += 1;
  }

  /** Area, centre and second moment of area of the ink inside, or null if there is none. */
  get inside() {
    if (!this.inked.length) return null;
    const area = this.area / this.total;
    return combineMass(this.inked.map((centre) => ({ area, centre, inertia: (area * area) / 6 })));
  }

  /** What the ink inside holds up: { kg, centre, spread }, or null. spread is how far from the centre it works. */
  get lift() {
    const inside = this.ink?.lift ? this.inside : null;
    if (!inside) return null;
    const { area, centre, inertia } = inside;
    return { kg: area * this.ink.lift, centre, spread: Math.sqrt(inertia / area) };
  }
}

function gridInside(points) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.sqrt(signedArea(points) / CELLS);
  const cells = [];
  for (let x = left + step / 2; x < right; x += step) {
    for (let y = bottom + step / 2; y < top; y += step) {
      if (containsPoint(points, { x, y })) cells.push({ x, y });
    }
  }
  return cells;
}
