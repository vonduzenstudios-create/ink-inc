import { areaMass, lineMass, pathLength } from './geometry.js';
import { strainOf } from './inks.js';

const FULL = 1e-6; // square metres of space that no longer count

/** How many times its own room a shape can take of an ink. */
const mostOf = ({ overfill }) => overfill?.most ?? 1;

/** Ink poured into a closed shape. It always covers the whole inside evenly, and gets darker. Gas can be pressed in past full. */
export class Fill {
  /** The ink inside, or null while it is empty. A shape holds only one kind. */
  ink = null;
  /** Square metres of ink that were poured in. */
  poured = 0;

  /** @param points the closed outline
   *  @param width how thick the outline is
   *  @param holds true if there is something inside, such as the player. Only gas can go around it */
  constructor(points, width, holds = false) {
    this.holds = holds;
    this.rim = lineMass(points, width, true);
    this.space = areaMass(points);
    const rimInside = (pathLength([...points, points[0]]) * width) / 2;
    this.area = Math.max(0, this.space.area - rimInside);
  }

  /** How full it is, from 0 to 1, and more with gas that was pressed in. */
  get share() {
    const isFull = Math.abs(this.area - this.poured) <= FULL;
    return isFull || !this.area ? 1 : this.poured / this.area;
  }

  /** How close the gas inside is to bursting the outline, from 0 to 1. */
  get strain() {
    return this.ink ? strainOf(this.ink, this.share) : 0;
  }

  /** Square metres of an ink that can still be poured in. Gas bursts the outline once there is no more. */
  roomFor(ink) {
    return Math.max(0, this.area * mostOf(ink) - this.poured);
  }

  /** Square metres that are left until it is just full. */
  get areaLeft() {
    return Math.max(0, this.area - this.poured);
  }

  /** True if some of this ink still fits in. */
  takes(ink) {
    if (this.holds && !ink.lift) return false;
    return this.roomFor(ink) > FULL && (!this.ink || this.ink.id === ink.id);
  }

  /** Move along with the outline. `to` maps an old place to the new one. */
  move(to) {
    this.rim.centre = to(this.rim.centre);
    this.space.centre = to(this.space.centre);
  }

  /** Add this many square metres of an ink. */
  pour(area, ink) {
    this.ink ??= ink;
    this.poured = Math.min(this.area * mostOf(ink), this.poured + area);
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
