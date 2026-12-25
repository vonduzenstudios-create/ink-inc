import { METRES_PER_UNIT } from './inks.js';

/** A separate reserve for each ink in the level. Ink that became real never comes back. */
export class Reserves {
  /** @param {Record<string, number>} capacity units of each ink, such as { black: 14 }. Infinity never runs out. */
  constructor(capacity) {
    this.capacity = { ...capacity };
    this.refill();
  }

  refill() {
    this.left = { ...this.capacity };
  }

  /** How many metres of line this ink, on this brush, can still draw. */
  metresLeft(ink) {
    return (this.left[ink.id] * METRES_PER_UNIT) / ink.cost;
  }

  /** Whether there is enough left of every ink for all of these: { ink, cost }. */
  covers(items) {
    const needed = {};
    for (const { ink, cost } of items) needed[ink.id] = (needed[ink.id] ?? 0) + cost;
    return Object.entries(needed).every(([id, cost]) => cost <= this.left[id] + 1e-6);
  }

  /** Use up ink for a line of this length. */
  spend(ink, metres) {
    this.left[ink.id] = Math.max(0, this.left[ink.id] - (metres * ink.cost) / METRES_PER_UNIT);
  }

  /** How many square metres of a closed shape this ink can still fill. */
  areaLeft(ink) {
    return (this.left[ink.id] * METRES_PER_UNIT ** 2) / ink.fillCost;
  }

  /** Use up ink for filling this many square metres. */
  spendOnFill(ink, area) {
    this.left[ink.id] = Math.max(0, this.left[ink.id] - (area * ink.fillCost) / METRES_PER_UNIT ** 2);
  }

  /** Give back ink for a line that never became real. */
  refund(ink, metres) {
    this.left[ink.id] = Math.min(this.capacity[ink.id], this.left[ink.id] + (metres * ink.cost) / METRES_PER_UNIT);
  }

  /** Use up a number of units, or give them back if it is negative. */
  take(ink, units) {
    this.left[ink.id] = Math.min(this.capacity[ink.id], Math.max(0, this.left[ink.id] - units));
  }

  /** Share of the level's ink that is still left, from 0 to 1. It stays 1 if any of it never runs out. */
  get share() {
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    const capacity = sum(this.capacity);
    return capacity === Infinity || !capacity ? 1 : sum(this.left) / capacity;
  }
}
