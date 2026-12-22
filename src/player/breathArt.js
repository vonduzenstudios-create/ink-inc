import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { InkStrokes } from './inkStrokes.js';
import { smooth } from './poses.js';

const RADIUS = 0.37; // metres around the middle of the head
const SHOW = 0.18; // seconds in which it is drawn, and in which it goes
const BLACK = new THREE.Color(INK);
const AIR = new THREE.Color(0x5aa9e6);
const LAST = new THREE.Color(0xe0392b);
const LOW = 0.35; // share of breath from which it turns red and beats

/** The breath that someone has left: a ring around the head that runs out, and fills up again in air. */
export class BreathArt {
  strokes = new InkStrokes({ capacity: 1500 });
  #shown = 0;

  get mesh() {
    return this.strokes.mesh;
  }

  /** head is its place from where the mesh is, and dt the seconds since the last time. */
  draw(breath, head, time, dt) {
    const way = breath < 1 ? 1 : -1;
    this.#shown = Math.min(1, Math.max(0, this.#shown + (way * dt) / SHOW));
    const { strokes } = this;
    strokes.begin();
    if (this.#shown > 0 && breath > 0.004) {
      const low = smooth((LOW - breath) / 0.15);
      const beat = low * Math.max(0, Math.sin(time * 13)) ** 2;
      const r = RADIUS * (0.8 + 0.2 * smooth(this.#shown)) * (1 + 0.1 * beat);
      const boil = Math.floor(time * 7) * 2.3;
      const count = Math.max(3, Math.ceil(breath * 44));
      // It starts at the top and runs out clockwise, like a clock.
      const points = Array.from({ length: count + 1 }, (_, i) => {
        const a = Math.PI / 2 + (i / count) * breath * Math.PI * 2;
        const wobble = r * (1 + 0.02 * Math.sin(a * 3 + boil));
        return { x: head.x + Math.cos(a) * wobble, y: head.y + Math.sin(a) * wobble };
      });
      const size = smooth(this.#shown) * (1 + 0.35 * beat);
      strokes.line(points, () => 0.105 * size, BLACK);
      strokes.line(points, () => 0.055 * size, AIR.clone().lerp(LAST, low));
    }
    strokes.end();
  }

  /** Take it away at once. */
  hide() {
    this.#shown = 0;
    this.strokes.begin();
    this.strokes.end();
  }

  dispose() {
    this.strokes.dispose();
  }
}
