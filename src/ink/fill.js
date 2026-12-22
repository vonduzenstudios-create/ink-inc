import { areaMass, lineMass, pathLength } from './geometry.js';

const FULL = 1e-6; // square metres of space that no longer count

/** Ink poured into a closed shape. It always covers the whole inside evenly, and gets darker. */
export class Fill {
  /** The ink inside, or null while it is empty. A shape holds only one kind. */
  ink = null;
  /** Square metres of ink that were poured in. */
  poured = 0;

  /** @param points the closed outline
   *  @param width how thick the outline is */
  constructor(points, width) {
    this.rim = lineMass(points, width, true);
    this.space = areaMass(points);
    const rimInside = (pathLength([...points, points[0]]) * width) / 2;
    this.area = Math.max(0, this.space.area - rimInside);
  }

  /** How full it is, from 0 to 1. */
  get share() {
    return this.areaLeft > FULL ? this.poured / this.area : 1;
  }

  /** Square metres of ink that still fit in. */
  get areaLeft() {
    return Math.max(0, this.area - this.poured);
  }

  /** True if some of this ink still fits in. */
  takes(ink) {
    return this.share < 1 && (!this.ink || this.ink.id === ink.id);
  }

  /** Returns a function that puts it back to how it is now. */
  save() {
    const { rim, space } = this;
    const now = { ...this, rim: { ...rim }, space: { ...space } };
    return () => Object.assign(this, now);
  }

  /** Move along with the outline. `to` maps an old place to the new one. */
  move(to) {
    this.rim.centre = to(this.rim.centre);
    this.space.centre = to(this.space.centre);
  }

  /** Add this many square metres of an ink. */
  pour(area, ink) {
    this.ink ??= ink;
    this.poured = Math.min(this.area, this.poured + area);
  }

  /** Area, centre and second moment of area of the ink inside, or null if there is none. */
  get inside() {
    if (!this.poured) return null;
    const { area, centre, inertia } = this.space;
    return { area: this.poured, centre, inertia: (inertia * this.poured) / area };
  }

  /** What the ink inside holds up: { kg, centre, spread }, or null. spread is how far from the centre it works. */
  get lift() {
    const inside = this.ink?.lift ? this.inside : null;
    if (!inside) return null;
    const { area, centre, inertia } = inside;
    return { kg: area * this.ink.lift, centre, spread: Math.sqrt(inertia / area) };
  }
}
