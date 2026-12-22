import { page } from '../art/page.js';

const STEP = 1 / 120;
const GRAVITY = 13;
const AIR = 3.4; // share of its speed that still air takes per second, which is what makes it stream out behind
const FLUTTER = 7;
const TIGHTEN = 6; // passes that keep it at its length
const FAR = 1.5; // metres in one frame: the player was moved, and the cloth goes along
const FLOOR = 0.07; // metres over the feet

/** A strip of cloth that hangs from a place on the player and lags behind them. Only for show. */
export class Cloth {
  /** x and y are where it is tied, from between the shoulders, as in clothes.js. */
  constructor({ x, y, count, length }) {
    this.tie = { x, y };
    this.gap = length / (count - 1);
    this.world = Array.from({ length: count }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
    this.isNew = true;
    this.left = 0;
    this.age = 0;
  }

  /**
   * @param tie where it is tied now, from the feet
   * @param at where the feet are
   * @param turn where the player faces, from -1 to 1
   */
  update(dt, tie, at, turn) {
    const top = { x: at.x + tie.x, y: at.y + tie.y };
    const [first] = this.world;
    if (this.isNew || Math.hypot(top.x - first.x, top.y - first.y) > FAR) this.#hang(top, turn);
    this.isNew = false;
    const from = { x: first.x, y: first.y };
    this.left = Math.min(this.left + dt, 0.1);
    const steps = Math.floor(this.left / STEP);
    for (let i = 1; i <= steps; i++) {
      this.#step({ x: from.x + ((top.x - from.x) * i) / steps, y: from.y + ((top.y - from.y) * i) / steps });
    }
    this.left -= steps * STEP;
    // In slow motion there may be no step for a while. It still has to stay on the player.
    const dx = top.x - first.x;
    const dy = top.y - first.y;
    this.world.forEach((p, i) => {
      const share = 1 - i / this.world.length;
      p.x += dx * share;
      p.y += dy * share;
      p.px += dx * share;
      p.py += dy * share;
      this.#keepBehind(p, i, top.x, at.y, turn);
    });
    this.nodes = this.world.map(({ x, y }) => ({ x: x - at.x, y: y - at.y }));
  }

  #hang(top, turn) {
    this.world.forEach((p, i) => {
      p.x = p.px = top.x - Math.sign(turn) * i * this.gap * 0.25;
      p.y = p.py = top.y - i * this.gap * 0.97;
    });
  }

  #step(top) {
    this.age += STEP;
    const { world, gap } = this;
    const down = page.down.value; // it hangs askew on a tipped page
    const keep = Math.exp(-AIR * STEP);
    world.forEach((p, i) => {
      if (!i) return;
      const vx = (p.x - p.px) * keep;
      const vy = (p.y - p.py) * keep;
      const speed = Math.min(1, Math.hypot(vx, vy) / STEP / 7);
      p.px = p.x;
      p.py = p.y;
      p.x += vx + down.x * GRAVITY * STEP * STEP;
      p.y += vy + (Math.sin(this.age * 21 - i * 0.9) * FLUTTER * speed * (i / world.length) * 3 + down.y * GRAVITY) * STEP * STEP;
    });
    world[0].x = top.x;
    world[0].y = top.y;
    for (let pass = 0; pass < TIGHTEN; pass++) {
      for (let i = 1; i < world.length; i++) {
        const a = world[i - 1];
        const b = world[i];
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
        const off = (length - gap) / length;
        const share = i === 1 ? 1 : 0.5;
        b.x -= (b.x - a.x) * off * share;
        b.y -= (b.y - a.y) * off * share;
        if (i === 1) continue;
        a.x += (b.x - a.x) * off * 0.5;
        a.y += (b.y - a.y) * off * 0.5;
      }
    }
  }

  /** It hangs down their back, not through their chest, and doesn't sink into the floor. */
  #keepBehind(p, i, x, floor, turn) {
    if (!i) return;
    const most = -Math.min(0.13, i * 0.03) * Math.abs(turn);
    const ahead = (p.x - x) * Math.sign(turn) - most;
    if (ahead > 0) p.x -= ahead * 0.35 * Math.sign(turn);
    p.y = Math.max(p.y, floor + FLOOR);
  }
}
