import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { dist, pathLength } from './geometry.js';
import { METRES_PER_UNIT, PENCIL, SKETCHED_FOR, toolOf } from './inks.js';

export const DROP = '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 1C6 1 11 7 11 10.5a5 5 0 0 1-10 0C1 7 6 1 6 1z"/></svg>';

export const SKETCH_WIDTH = 0.09;
const TAG_GAP = 6; // pixels between tags that are side by side
const EDGE = 0.035; // metres that the pencil's outline is wide, on each side

/**
 * A pencil line. It has no physics: it only shows an idea, and what it would cost in ink. It is an
 * outline as wide as the ink will be, in a light shade of the colour of the tool that will ink it.
 */
export class Sketch {
  #group = new THREE.Group();
  #lead = lineMaterial(PENCIL.line, { vivid: true });
  #tint = lineMaterial(PENCIL.core, { vivid: true });
  #inkMaterial;
  #ink;
  #isNamed;
  #tagSize;

  /** What it would weigh in ink: { kg, filled }. It is null if another sketch tells it for both. */
  weight = null;

  /**
   * @param ink what it will be inked with, which can be changed later
   * @param isNamed whether its tag tells which tool that is, for levels with more than one
   */
  constructor({ scene, ink, isNamed = false }) {
    this.#isNamed = isNamed;
    this.ink = ink;
    this.#inkMaterial = lineMaterial(ink.line, { vivid: true });
    this.#group.position.z = 1.5;
    scene.add(this.#group);
    this.label = document.createElement('div');
    this.label.className = 'ink-cost';
    document.body.append(this.label);
  }

  get ink() {
    return this.#ink;
  }

  set ink(ink) {
    const isOther = !this.#ink || toolOf(ink) !== toolOf(this.#ink);
    this.#ink = ink;
    if (isOther && this.raw) this.set(this.raw, this.shape);
  }

  /** @param raw the path of the pencil, and shape what it would become in ink */
  set(raw, { points, closed }) {
    this.raw = raw;
    this.shape = { points, closed };
    this.length = pathLength(raw);
    this.#clear();
    const { width } = this.ink;
    this.#tint.uniforms.color.value.set(SKETCHED_FOR[toolOf(this.ink)].tint);
    // Both boil alike, so that the outline stays even.
    this.#tint.uniforms.seed.value = this.#lead.uniforms.seed.value;
    this.#add(lineGeometry(points, width, { closed }), this.#lead);
    this.#add(lineGeometry(points, width - 2 * EDGE, { closed }), this.#tint).position.z = 0.01;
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
    this.inked.position.z = 0.02;
  }

  /**
   * Keep the tag with its price and weight next to the line.
   * @param left how much ink there is to pay with
   * @param tags where other tags are on the screen, which this one stays clear of and is added to
   * @param at where to put it instead of at the top of the line
   */
  updateLabel(view, left, tags, at = null) {
    const { kg, filled } = this.weight ?? {};
    const weight = kg ? `<span class="weight">${kg} kg</span>` : '';
    const heaviest = filled ? `<small>filled: ${filled} kg</small>` : '';
    const name = this.#isNamed ? `<span class="tool">${SKETCHED_FOR[toolOf(this.ink)].label}</span>` : '';
    const text = `${name}${DROP}${this.cost.toFixed(1)}${weight}${heaviest}`;
    if (this.text !== text) {
      this.label.innerHTML = text;
      this.#tagSize = { width: this.label.offsetWidth, height: filled ? 36 : 20 };
    }
    this.text = text;
    this.label.classList.toggle('short', this.cost > left);
    const top = at ?? this.shape.points.reduce((a, b) => (b.y > a.y ? b : a));
    const { x, y: lowest } = view.worldToScreen(top.x, top.y);
    const { width, height } = this.#tagSize;
    let y = lowest;
    // From the lowest one up, move above each tag that is in the way.
    for (const tag of [...tags].sort((a, b) => b.y - a.y)) {
      const isBeside = Math.abs(tag.x - x) >= (tag.width + width) / 2 + TAG_GAP;
      if (!isBeside && y > tag.y - tag.height && y - height < tag.y) y = tag.y - tag.height;
    }
    tags.push({ x, y, width, height });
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
    this.#tint.dispose();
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
