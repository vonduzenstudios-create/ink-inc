import * as THREE from 'three';
import { lineMaterial } from '../art/lines.js';

const STREAKS = 34;
const POINTS = 26; // along each streak
const SPACING = 0.05; // seconds between them
const LIFE = 2.6; // seconds
const STILL = 0.3; // metres per second
const WIDTH = 0.055;
const COLOR = 0x8fa3bd;
const DEPTH = -3;

/** Pencil streaks that ride on the wind. They bend around whatever it flows around. */
export class WindArt {
  #streaks = [];
  #n = 1;

  constructor(air, root) {
    this.air = air;
    const count = STREAKS * POINTS * 2;
    this.geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['along', 1], ['offset', 2]]) {
      this.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
    }
    const index = [];
    for (let s = 0; s < STREAKS; s++) {
      for (let i = 0; i + 1 < POINTS; i++) {
        const o = (s * POINTS + i) * 2;
        index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
      }
    }
    this.geometry.setIndex(index);
    this.mesh = new THREE.Mesh(this.geometry, Object.assign(lineMaterial(COLOR, { shimmer: 0.012 }), { side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.position.z = DEPTH;
    root.add(this.mesh);
  }

  reset() {
    this.#streaks = [];
  }

  /** dt is game time. view is the visible part of the world: { x, y, width, height } around its middle. */
  render(dt, view) {
    while (this.#streaks.length < STREAKS) this.#streaks.push(this.#start(view, this.#random() * LIFE));
    const { position, along, offset } = this.geometry.attributes;
    this.#streaks.forEach((streak, s) => {
      streak.age += dt;
      this.#move(streak, dt);
      if (streak.age > LIFE) streak = this.#streaks[s] = this.#start(view, 0);
      const { trail, age } = streak;
      // Fades in and out by getting thinner.
      const strength = Math.min(1, age / 0.4, (LIFE - age) / 0.5);
      let far = 0;
      for (let i = 0; i < POINTS; i++) {
        const p = trail[Math.min(i, trail.length - 1)];
        const a = trail[Math.min(Math.max(0, i - 1), trail.length - 1)];
        const b = trail[Math.min(i + 1, trail.length - 1)];
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        far += Math.hypot(p.x - a.x, p.y - a.y);
        const half = l < 1e-4 ? 0 : (WIDTH / 2) * strength * Math.sin(Math.PI * Math.min(1, (i + 0.5) / trail.length)) ** 0.7;
        const nx = l ? (-(b.y - a.y) / l) * half : 0;
        const ny = l ? ((b.x - a.x) / l) * half : 0;
        for (const [k, side] of [[0, 1], [1, -1]]) {
          const v = (s * POINTS + i) * 2 + k;
          position.setXYZ(v, p.x + nx * side, p.y + ny * side, 0);
          along.setX(v, far);
          offset.setXY(v, nx * side, ny * side);
        }
      }
    });
    position.needsUpdate = along.needsUpdate = offset.needsUpdate = true;
  }

  #move(streak, dt) {
    streak.owed += dt;
    const steps = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < steps; i++) {
      const v = this.air.at(streak.x, streak.y);
      streak.x += (v.x * dt) / steps;
      streak.y += (v.y * dt) / steps;
      if (Math.hypot(v.x, v.y) < STILL) streak.age = Math.max(streak.age, LIFE - 0.25); // it has left the wind
    }
    streak.trail[0] = { x: streak.x, y: streak.y };
    if (streak.owed < SPACING) return;
    streak.owed = 0;
    streak.trail.unshift({ x: streak.x, y: streak.y });
    if (streak.trail.length > POINTS) streak.trail.pop();
  }

  /** Somewhere in view where a wind blows, with the path it would have come along. */
  #start(view, age) {
    const { winds } = this.air;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries++) {
      const wind = winds[Math.floor(this.#random() * winds.length)];
      const low = Math.max(wind.x, view.x - view.width * 0.65);
      const high = Math.min(wind.x + wind.w, view.x + view.width * 0.65);
      const bottom = Math.max(wind.y, view.y - view.height / 2);
      const top = Math.min(wind.y + wind.h, view.y + view.height / 2);
      if (low >= high || bottom >= top) continue;
      x = low + (high - low) * this.#random();
      y = bottom + (top - bottom) * this.#random();
      const v = this.air.at(x, y);
      if (Math.hypot(v.x, v.y) > 0.8) break;
    }
    const trail = [{ x, y }, { x, y }];
    const at = { x, y };
    for (let i = 0; age > 0 && i < Math.min(POINTS - 2, age / SPACING); i++) {
      const v = this.air.at(at.x, at.y);
      at.x -= v.x * SPACING;
      at.y -= v.y * SPACING;
      trail.push({ ...at });
    }
    return { x, y, age, owed: 0, trail };
  }

  /** Its own dice, so the page looks the same each time. */
  #random() {
    this.#n = (this.#n * 16807) % 2147483647;
    return this.#n / 2147483647;
  }
}
