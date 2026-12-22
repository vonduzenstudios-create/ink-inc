import { emit } from '../core/events.js';
import { DropsArt, RainArt } from './dropsArt.js';
import { PaintArt } from './paintArt.js';
import { WaterArt } from './waterArt.js';
import { WindArt } from './windArt.js';

const PATTER = 1.6; // drops that hit each metre of water per second in full rain

const SHALLOW = 0.05; // metres of water that rain doesn't splash in

/** Draws a level's water, wind and rain. It only watches Weather, and never changes it. */
export class WeatherArt {
  #owed = 0;

  constructor({ rain = 0, winds = [], bounds }, weather, root) {
    this.weather = weather;
    this.rain = rain;
    this.water = weather?.pools.length ? new WaterArt(weather, root) : null;
    this.wind = weather?.air ? new WindArt(weather.air, root) : null;
    this.paint = weather?.paint ? new PaintArt(weather, root, bounds) : null;
    this.drops = this.water ? new DropsArt(root, weather.gravity) : null;
    this.shower = rain ? new RainArt(rain, Math.max(-0.6, Math.min(0.6, (winds[0]?.vx ?? 0) * 0.035)), root) : null;
    this.reset();
  }

  reset() {
    this.water?.reset();
    this.wind?.reset();
    this.drops?.reset();
    this.paint?.reset();
  }

  /** alpha lies between the last two steps, dt is game time, and view tells which part of the page shows. */
  render(alpha, dt, { x, y }, { width, height }) {
    this.water?.render(alpha, dt);
    this.paint?.render(alpha, dt);
    this.wind?.render(dt, { x, y, width, height });
    this.shower?.render(dt, { x, y });
    if (!this.drops) return;
    for (const splash of this.weather.splashes.splice(0)) {
      this.drops.splash(splash);
      emit('splash', splash);
    }
    this.#owed += this.rain * PATTER * width * dt;
    for (; this.#owed > 1; this.#owed--) {
      const at = x + (Math.random() - 0.5) * width;
      const surface = this.#surfaceAt(at, alpha);
      if (Number.isFinite(surface)) this.drops.patter(at, surface);
    }
    this.drops.render(dt, (at, y) => this.#surfaceAt(at, alpha, y), (at, y) => this.weather.isInside(at, y));
  }

  /** Height of the water at x, in the space at y or else out in the open. -Infinity if it is dry there. */
  #surfaceAt(x, alpha, y = Infinity) {
    const [pool] = this.weather.pools;
    if (y !== Infinity && !pool.holds(x, y)) return Infinity; // it has hit the ground
    const surface = pool.surfaceAt(x, y, alpha);
    return surface > pool.floorAt(x, y) + SHALLOW ? surface : -Infinity;
  }

  dispose() {
    this.reset();
    this.paint?.dispose();
  }
}
