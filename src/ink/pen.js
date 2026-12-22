import { dist } from './geometry.js';

const GAP = 0.01;
const NO_FILTER = [undefined, undefined, undefined, undefined];

/**
 * Moves the tip of the pen through the world. It can't enter solid things, and slides along
 * them. `blocks` is a function that says whether a collider is in the way.
 */
export class Pen {
  /** @param width how wide a line it draws */
  constructor({ RAPIER, world }, width) {
    this.world = world;
    this.ball = new RAPIER.Ball(width / 2 + GAP);
    this.core = new RAPIER.Ball((width / 2) * 0.7);
  }

  /** True if a line could already lie here. A little more forgiving than drawing is. */
  fits(p, blocks) {
    return !this.world.intersectionWithShape(p, 0, this.core, ...NO_FILTER, blocks);
  }

  #isFree(p, blocks) {
    return !this.world.intersectionWithShape(p, 0, this.ball, ...NO_FILTER, blocks);
  }

  /** The nearest free spot to where the player clicked, or null if it is deeper than `reach` inside something. */
  findStart(p, blocks, reach = 0.5) {
    if (this.#isFree(p, blocks)) return p;
    for (let r = 0.05; r <= reach; r += 0.05) {
      for (let i = 0; i < 24; i++) {
        const t = Math.PI / 2 + (i / 24) * Math.PI * 2;
        const q = { x: p.x + Math.cos(t) * r, y: p.y + Math.sin(t) * r };
        if (this.#isFree(q, blocks)) return q;
      }
    }
    return null;
  }

  /** The points the tip passes through on its way from one place toward another. */
  move(from, to, blocks) {
    const path = [];
    let at = from;
    let move = { x: to.x - from.x, y: to.y - from.y };
    for (let bounce = 0; bounce < 3; bounce++) {
      if (Math.hypot(move.x, move.y) < 1e-4) break;
      const hit = this.world.castShape(at, 0, move, this.ball, 0, 1, true, ...NO_FILTER, blocks);
      const t = hit ? Math.max(0, hit.time_of_impact - 1e-3) : 1;
      const next = { x: at.x + move.x * t, y: at.y + move.y * t };
      if (dist(at, next) > 1e-4) path.push(next);
      at = next;
      if (!hit) break;
      // Spend the rest of the movement along the surface.
      const along = { x: -hit.normal1.y, y: hit.normal1.x };
      const rest = (move.x * along.x + move.y * along.y) * (1 - t);
      const away = this.#awayFrom(hit, move);
      at = { x: at.x + away.x * 1e-3, y: at.y + away.y * 1e-3 };
      move = { x: along.x * rest, y: along.y * rest };
    }
    return path;
  }

  #awayFrom({ normal1: n }, move) {
    const sign = n.x * move.x + n.y * move.y > 0 ? -1 : 1;
    return { x: n.x * sign, y: n.y * sign };
  }
}
