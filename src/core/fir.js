import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { page } from '../art/page.js';
import { APPLE, DOOR, INK, WOOD } from '../art/palette.js';

const GREEN = 0x3c8f4c;
const DARK = 0x9fb3a4; // a bulb that is off
const BULBS = [APPLE, DOOR, 0x4f8fd8, 0xff8fc0];
const BEHIND = -4.5; // in front of the clouds, behind everything that can be touched

/**
 * A Christmas tree on the page behind the level: { x, y, h }, with its foot at (x, y), or `roots` below that. Nothing touches it. Its
 * lights go on once the exit is open, so a level that has something to hang up ends with a lit tree.
 */
export class Fir {
  group = new THREE.Group();
  #bulbs = [];

  constructor({ x, y, h, tiers = Math.max(3, Math.round(h / 4)), roots = 0 }) {
    this.group.position.set(x, y, BEHIND);
    const trunk = h * 0.09;
    this.group.add(outlinedShape([{ x: -h * 0.035, y: -roots }, { x: h * 0.035, y: -roots }, { x: h * 0.03, y: trunk * 1.6 }, { x: -h * 0.03, y: trunk * 1.6 }], WOOD, { line: 0.12 }));
    const [low, high] = [trunk, h * 0.95];
    const step = (high - low) / (tiers + 0.35);
    for (let i = 0; i < tiers; i++) {
      const foot = low + i * step;
      const half = h * 0.3 * (1 - i / (tiers + 0.4));
      const top = Math.min(high, foot + step * 1.45);
      const narrow = i === tiers - 1 ? 0.05 : half * 0.34;
      const teeth = Math.max(4, Math.round(half * 1.6));
      const hem = Array.from({ length: teeth * 2 + 1 }, (_, k) => ({ x: -half + (half * k) / teeth, y: foot + (k % 2 ? step * 0.12 : 0) + step * 0.16 * (1 - Math.abs(k / teeth - 1)) * -1 + step * 0.16 }));
      const tier = outlinedShape([...hem, { x: narrow, y: top }, { x: -narrow, y: top }], GREEN, { line: 0.12, inner: 0.05, gap: 0.2 });
      tier.position.z = i * 0.05;
      this.group.add(tier);
      // A garland that sags from one side to the other, with a bulb at every turn.
      const across = half * 0.72;
      const at = foot + step * 0.52;
      const garland = Array.from({ length: 17 }, (_, k) => k / 8 - 1).map((t) => ({ x: t * across, y: at + step * 0.2 * (t * t - 0.6) + t * step * 0.08 }));
      this.#line(garland, 0.06, INK, i * 0.05 + 0.03);
      for (let k = 1; k < 16; k += half > 2.5 ? 2 : 4) this.#bulb(garland[k], BULBS[(k + i) % BULBS.length], k + i * 3, i * 0.05 + 0.034);
    }
    const star = Array.from({ length: 10 }, (_, i) => ({ r: h * (i % 2 ? 0.018 : 0.042), t: Math.PI / 2 + (i * Math.PI) / 5 })).map(({ r, t }) => ({ x: Math.cos(t) * r, y: h * 0.965 + Math.sin(t) * r }));
    const gold = new THREE.Mesh(fillGeometry(star), lineMaterial(DARK));
    gold.position.z = tiers * 0.05 + 0.05;
    this.group.add(gold);
    this.#bulbs.push({ mesh: gold, on: new THREE.Color(DOOR), off: new THREE.Color(0xe9dfc0), beat: null });
    this.#line([...star, star[0]], 0.1, INK, tiers * 0.05 + 0.06);
  }

  #line(points, width, color, z) {
    const mesh = new THREE.Mesh(lineGeometry(points, width), lineMaterial(color));
    mesh.position.z = z;
    this.group.add(mesh);
  }

  #bulb(at, color, beat, z) {
    this.#line([at], 0.36, INK, z);
    const mesh = new THREE.Mesh(lineGeometry([at], 0.24), lineMaterial(color));
    mesh.position.z = z + 0.002;
    this.group.add(mesh);
    this.#bulbs.push({ mesh, on: new THREE.Color(color), off: new THREE.Color(DARK), beat });
  }

  /** Every other bulb blinks in turn while the lights are on. */
  light(isOn) {
    const turn = Math.floor(page.time.value * 1.6);
    for (const { mesh, on, off, beat } of this.#bulbs) mesh.material.uniforms.color.value.copy(isOn && (beat === null || (beat + turn) % 3) ? on : off);
  }
}
