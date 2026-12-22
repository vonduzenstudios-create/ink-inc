import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { dist, pathLength } from './geometry.js';
import { METRES_PER_UNIT, PENCIL } from './inks.js';

export const DROP = '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 1C6 1 11 7 11 10.5a5 5 0 0 1-10 0C1 7 6 1 6 1z"/></svg>';

export const SKETCH_WIDTH = 0.09;

/**
 * A pencil line. It has no physics: it only shows an idea, and what it would cost in ink.
 */
export class Sketch {
  #group = new THREE.Group();
  #lead = lineMaterial(PENCIL.line, { vivid: true });
  #inkMaterial;

  /** What it would weigh in ink: { kg, filled }. It is null if another sketch tells it for both. */
  weight = null;

  /** @param ink what it would be inked with, which can be changed later */
  constructor({ scene, ink }) {
    this.ink = ink;
    this.#inkMaterial = lineMaterial(ink.line, { vivid: true });
    this.#group.position.z = 1.5;
    scene.add(this.#group);
    this.label = document.createElement('div');
    this.label.className = 'ink-cost';
    document.body.append(this.label);
  }

  /** @param raw the path of the pencil, and shape what it would become in ink */
  set(raw, { points, closed }) {
    this.raw = raw;
    this.shape = { points, closed };
    this.length = pathLength(raw);
    this.#clear();
    // Two thin strokes, slightly apart, look more like graphite than one even line.
    const second = points.map((p, i) => ({
      x: p.x + 0.035 * Math.sin(i * 0.31),
      y: p.y + 0.035 * Math.cos(i * 0.23),
    }));
    this.#add(lineGeometry(points, 0.055, { closed }), this.#lead);
    this.#add(lineGeometry(second, 0.025, { closed }), this.#lead);
  }

  /** Put it back on the page after it was disposed of, or give it back an earlier shape. */
  restore(scene, raw, shape) {
    scene.add(this.#group);
    document.body.append(this.label);
    this.set(raw, shape);
  }

  /** Units of ink it takes to ink this. */
  get cost() {
    return (this.length * this.ink.cost) / METRES_PER_UNIT;
  }

  /** Show the first part of the line in ink, up to this many metres. */
  showInked(metres) {
    this.inked?.geometry.dispose();
    this.inked?.removeFromParent();
    this.inked = null;
    if (metres <= 0) return;
    const part = [this.raw[0]];
    let left = metres;
    for (let i = 1; i < this.raw.length && left > 0; i++) {
      const a = this.raw[i - 1];
      const b = this.raw[i];
      const t = Math.min(1, left / (dist(a, b) || 1));
      part.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      left -= dist(a, b);
    }
    this.#inkMaterial.uniforms.color.value.set(this.ink.line);
    this.inked = this.#add(lineGeometry(part, this.ink.width), this.#inkMaterial);
    this.inked.position.z = 0.01;
  }

  /** Keep the tag with its price and weight next to the line. `left` is how much ink there is to pay with. */
  updateLabel(view, left, at = null) {
    const { kg, filled } = this.weight ?? {};
    const weight = kg ? `<span class="weight">${kg} kg</span>` : '';
    const heaviest = filled ? `<small>filled: ${filled} kg</small>` : '';
    const text = `${DROP}${this.cost.toFixed(1)}${weight}${heaviest}`;
    if (this.text !== text) this.label.innerHTML = text;
    this.text = text;
    this.label.classList.toggle('short', this.cost > left);
    const top = at ?? this.shape.points.reduce((a, b) => (b.y > a.y ? b : a));
    const { x, y } = view.worldToScreen(top.x, top.y);
    this.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) translateY(-8px)`;
  }

  /** Shake the price tag, because this can't be inked now. */
  refuse() {
    this.label.classList.remove('refused');
    void this.label.offsetWidth; // restarts the animation
    this.label.classList.add('refused');
  }

  dispose() {
    this.#clear();
    this.#group.removeFromParent();
    this.#lead.dispose();
    this.#inkMaterial.dispose();
    this.label.remove();
  }

  #add(geometry, material) {
    const mesh = new THREE.Mesh(geometry, material);
    this.#group.add(mesh);
    return mesh;
  }

  #clear() {
    for (const { geometry } of this.#group.children) geometry.dispose();
    this.#group.clear();
    this.inked = null;
  }
}
