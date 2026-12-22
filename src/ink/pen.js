import { dist } from './geometry.js';
import { LINE_WIDTH } from './inks.js';

const RADIUS = LINE_WIDTH / 2;
const GAP = 0.01;

/** Moves the tip of the pen through the world. It can't enter solid things, and slides along them. */
export class Pen {
  constructor({ RAPIER, world }) {
    this.world = world;
    this.ball = new RAPIER.Ball(RADIUS + GAP);
  }

  #isFree(p) {
    return !this.world.intersectionWithShape(p, 0, this.ball);
  }

  /** The nearest free spot to where the player clicked, or null if it is deep inside something. */
  findStart(p) {
    if (this.#isFree(p)) return p;
    for (let r = 0.05; r <= 0.5; r += 0.05) {
      for (let i = 0; i < 24; i++) {
        const t = Math.PI / 2 + (i / 24) * Math.PI * 2;
        const q = { x: p.x + Math.cos(t) * r, y: p.y + Math.sin(t) * r };
        if (this.#isFree(q)) return q;
      }
    }
    return null;
  }

  /** The points the tip passes through on its way from one place toward another. */
  move(from, to) {
    const path = [];
    let at = from;
    let move = { x: to.x - from.x, y: to.y - from.y };
    for (let bounce = 0; bounce < 3; bounce++) {
      if (Math.hypot(move.x, move.y) < 1e-4) break;
      const hit = this.world.castShape(at, 0, move, this.ball, 0, 1, true);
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
