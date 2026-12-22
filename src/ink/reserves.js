import { INKS, METRES_PER_UNIT } from './inks.js';

/** A separate reserve for each ink in the level. Ink that became real never comes back. */
export class Reserves {
  /** @param {Record<string, number>} capacity units of each ink, such as { black: 14 } */
  constructor(capacity) {
    this.capacity = { ...capacity };
    this.refill();
  }

  refill() {
    this.left = { ...this.capacity };
  }

  /** How many metres of line this ink can still draw. */
  metresLeft(id) {
    return (this.left[id] * METRES_PER_UNIT) / INKS[id].cost;
  }

  /** Use up ink for a line of this length. */
  spend(id, metres) {
    this.left[id] = Math.max(0, this.left[id] - (metres * INKS[id].cost) / METRES_PER_UNIT);
  }

  /** How many square metres of a closed shape this ink can still fill. */
  areaLeft(id) {
    return (this.left[id] * METRES_PER_UNIT ** 2) / INKS[id].fillCost;
  }

  /** Use up ink for filling this many square metres. */
  spendOnFill(id, area) {
    this.left[id] = Math.max(0, this.left[id] - (area * INKS[id].fillCost) / METRES_PER_UNIT ** 2);
  }

  /** Give back ink for a line that never became real. */
  refund(id, metres) {
    this.left[id] = Math.min(this.capacity[id], this.left[id] + (metres * INKS[id].cost) / METRES_PER_UNIT);
  }

  /** Share of the level's ink that is still left, from 0 to 1. */
  get share() {
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    return sum(this.left) / sum(this.capacity);
  }
}
