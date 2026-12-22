import { INKS, METRES_PER_UNIT } from './inks.js';

/** A separate reserve for each ink in the level. Only erasable inks can be refunded. */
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

  refund(id, metres) {
    this.left[id] = Math.min(this.capacity[id], this.left[id] + (metres * INKS[id].cost) / METRES_PER_UNIT);
  }

  /** Share of the level's graded ink that is still left, from 0 to 1. */
  get share() {
    const graded = Object.keys(this.capacity).filter((id) => INKS[id].graded);
    const sum = (o) => graded.reduce((total, id) => total + o[id], 0);
    return sum(this.left) / sum(this.capacity);
  }
}
