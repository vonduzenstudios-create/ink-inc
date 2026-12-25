import { Cannon } from './cannon.js';
import { Helmet } from './helmet.js';
import { Squid } from './squid.js';
import { Whale } from './whale.js';

/*
 * What there is out at sea: cannons, whales, giant squids and diving helmets. Each says in its own file what a level
 * tells about it. Ships are blocks (ship.js), and treasure is an apple or a ball that looks different (treasure.js).
 */
export class Sea {
  constructor({ cannons = [], whales = [], squids = [], helmets = [] }, kit) {
    this.cannons = cannons.map((spec) => new Cannon(spec, kit));
    this.whales = whales.map((spec) => new Whale(spec, kit));
    this.squids = squids.map((spec) => new Squid(spec, kit));
    this.helmets = helmets.map((spec) => new Helmet(spec));
    /** What the level adds to its list of things that move. The physics never moves them. */
    this.movers = this.#machines.flatMap(({ movers }) => movers);
    this.scenery = [...this.#machines, ...this.helmets].flatMap(({ scenery }) => scenery);
  }

  get #machines() {
    return [...this.cannons, ...this.whales, ...this.squids];
  }

  /** Whether the player wears a diving helmet. */
  get isDiver() {
    return this.helmets.some(({ isTaken }) => isTaken);
  }

  /** Before each physics step. getLoads gives every loose body, and the motor is the player's, or null while there is none. */
  fixedUpdate(dt, motor, getLoads) {
    const at = motor?.body.translation();
    if (at) for (const helmet of this.helmets) if (helmet.isNear(at)) helmet.take();
    const machines = this.#machines;
    if (!machines.length) return;
    const loads = getLoads();
    for (const machine of machines) machine.move(dt, { loads, motor });
  }

  /** What a squid just did to the player: { kind, a, b } as in src/deaths, or null. */
  takeHarm() {
    return this.squids.map((squid) => squid.takeHarm()).find(Boolean) ?? null;
  }

  render(dt) {
    for (const thing of [...this.#machines, ...this.helmets]) thing.render(dt);
  }

  reset() {
    for (const thing of [...this.#machines, ...this.helmets]) thing.reset();
  }
}
