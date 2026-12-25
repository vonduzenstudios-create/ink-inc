/*
 * Which way things fall. On most pages that is straight down everywhere. A level can say otherwise:
 *
 *   gravity: 0.35                           everything weighs that share of what it does on Earth
 *   planets: [{ x, y, r, pull }]            things fall toward the nearest planet, from any side of it. `pull` is a share like
 *                                           gravity. The level still needs a round solid there, see levels/space/kit.js
 *   zones: [{ x, y, w, h, way, pull }]      in this box things fall another way: 'down', 'up', 'left' or 'right'
 *   holes: [{ x, y, r, pull, reach }]       a black hole, which draws loose things in from as far as `reach` (blackHole.js)
 *
 * The player's feet turn to wherever down is.
 */

export const EARTH = 20; // metres per second squared
export const WAYS = { down: { x: 0, y: -1 }, up: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const PULL = 0.5; // of a planet or zone that doesn't say

/** Whether things fall different ways in different parts of a level. */
export const isUneven = ({ planets = [], zones = [] }) => planets.length + zones.length > 0;

export class Gravity {
  /** @param level its data, or nothing for a page like most */
  constructor({ gravity = 1, planets = [], zones = [], holes = [] } = {}) {
    this.share = gravity;
    this.planets = planets;
    this.zones = zones;
    this.holes = holes;
    this.isUneven = isUneven({ planets, zones });
  }

  /** The zone that a place is in, if any. */
  zoneAt({ x, y }) {
    return this.zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
  }

  /** How fast things speed up at a place, as { x, y }, without what a black hole adds. */
  at({ x, y }) {
    const zone = this.zoneAt({ x, y });
    if (zone) return scaled(WAYS[zone.way], (zone.pull ?? PULL) * EARTH);
    if (!this.planets.length) return { x: 0, y: -this.share * EARTH };
    let nearest = null;
    let least = Infinity;
    for (const planet of this.planets) {
      const height = Math.hypot(planet.x - x, planet.y - y) - planet.r;
      if (height < least) [nearest, least] = [planet, height];
    }
    const [dx, dy] = [nearest.x - x, nearest.y - y];
    const far = Math.hypot(dx, dy) || 1;
    return scaled({ x: dx / far, y: dy / far }, (nearest.pull ?? PULL) * EARTH);
  }

  /** What black holes add for something loose. They pull harder the nearer it is. */
  drawAt({ x, y }) {
    let [ax, ay] = [0, 0];
    for (const hole of this.holes) {
      const [dx, dy] = [hole.x - x, hole.y - y];
      const far = Math.max(hole.r * 0.5, Math.hypot(dx, dy));
      if (far > hole.reach) continue;
      const edge = Math.min(1, (hole.reach - far) / 2); // it begins gently
      const force = (hole.pull * EARTH * hole.r * edge) / far;
      ax += (dx / far) * force;
      ay += (dy / far) * force;
    }
    return { x: ax, y: ay };
  }
}

const scaled = ({ x, y }, by) => ({ x: x * by, y: y * by });

/** A vector as it looks to someone who is turned by some radians, */
export function inward({ x, y }, turn) {
  if (!turn) return { x, y };
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: x * cos + y * sin, y: y * cos - x * sin };
}

/** and back to how it is on the page. */
export function outward({ x, y }, turn) {
  if (!turn) return { x, y };
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}
