import * as THREE from 'three';
import { lineGeometry, lineMaterial, outlinedShape, subdivide } from '../art/lines.js';
import { INK, WOOD } from '../art/palette.js';
import { page } from '../art/page.js';
import { emit, on } from '../core/events.js';
import { InkStrokes } from '../player/inkStrokes.js';
import { lampArt } from '../art/lampArt.js';
import { BangArt } from './bangArt.js';
import { BurntArt } from './burntArt.js';
import { FlamesArt } from './flamesArt.js';
import { CELL } from './paperFire.js';

const SPARKS = 7; // each second for every flame of full size, but never more than
const MOST_SPARKS = 45;
const STEAM = 0.75; // seconds that a puff lasts
const BLACK = new THREE.Color(INK);
const EMBER = new THREE.Color(0xff6a1f);
const GLOW = new THREE.Color(0xffc23c);
const CHUNKS_FALL = 20; // metres per second squared
const DAMP = new THREE.Color(0x7fb2dd);

/**
 * Everything that shows fire: the flames, sparks, steam, the burned page and the wood of fires on the
 * ground. It takes what burns from Fire, or from FireTrack in a replay, as
 * { hearths, paper, flames }.
 */
export class FireArt {
  #sparks = [];
  #steam = [];
  #due = 0;
  #chunks = []; // of what has burst
  #extra = []; // flames that only burn in this frame
  #bangs = null; // made for the first firecracker that goes off
  #stopListening;

  constructor(root, source, { getWind = () => 0 } = {}) {
    this.source = source;
    this.getWind = getWind;
    this.group = new THREE.Group();
    for (const hearth of source.hearths) this.group.add(hearth.lamp ? lampArt(hearth, () => !hearth.out) : woodpile(hearth));
    root.add(this.group);
    this.over = new THREE.Group(); // not part of the level's art, which is sketched in line by line
    root.parent.add(this.over);
    if (source.paper?.wait === null) this.group.add(looseSheet(source.paper));
    this.burnt = source.paper ? new BurntArt(this.over, source.paper) : null;
    this.flames = new FlamesArt(this.over, this.burnt?.uniforms ?? null);
    this.strokes = new InkStrokes({ capacity: 14000 });
    this.strokes.mesh.position.z = 6.4;
    this.over.add(this.strokes.mesh);
    const stops = [on('flames', (list) => this.#extra.push(...list)), on('douse', (at) => this.#puff(at)), on('burnUp', (at) => (at.bang ? this.#bang(at) : at.smash ? this.#burst(at) : this.#collapse(at)))];
    this.#stopListening = () => stops.forEach((stop) => stop());
  }

  reset() {
    this.#sparks = [];
    this.#steam = [];
    this.#chunks = [];
    this.#extra = [];
    this.#bangs?.clear();
    this.flames.clear();
  }

  /** dt is game time, so fire slows down and stands still with everything else. */
  render(view, dt) {
    const flames = [...this.source.flames, ...this.#extra];
    this.#extra = [];
    this.burnt?.update();
    this.flames.render(view, flames, dt, this.getWind(view.camera.position));
    this.#move(flames, dt);
    this.#draw();
    this.#bangs?.render(dt);
  }

  #move(flames, dt) {
    this.#due += Math.min(MOST_SPARKS, flames.reduce((sum, { size }) => sum + size, 0) * SPARKS) * dt * 0.35;
    for (; this.#due > 1; this.#due--) {
      const from = flames[Math.floor(Math.random() * flames.length)];
      if (from) this.#spark(from.x + (Math.random() - 0.5) * 0.3, from.y + 0.3, 1.2 + Math.random() * 2);
    }
    for (const s of this.#sparks) {
      s.age += dt;
      s.vx += (Math.sin(s.age * 6 + s.turn) * 5 - s.vx * 1.6) * dt;
      s.vy += (1.6 - s.vy) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.#sparks = this.#sparks.filter(({ age, life }) => age < life);
    for (const s of this.#steam) {
      s.age += dt;
      s.y += dt * (1.5 - s.age);
      s.x += s.vx * dt;
    }
    this.#steam = this.#steam.filter(({ age }) => age < STEAM);
    for (const c of this.#chunks) {
      c.age += dt;
      c.vx += page.down.value.x * CHUNKS_FALL * dt;
      c.vy += page.down.value.y * CHUNKS_FALL * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.turn += c.spin * dt;
    }
    this.#chunks = this.#chunks.filter(({ age, life }) => age < life);
  }

  #spark(x, y, speed) {
    if (this.#sparks.length > 120) return;
    this.#sparks.push({ x, y, vx: (Math.random() - 0.5) * 2, vy: speed, age: 0, life: 0.7 + Math.random() * 1.1, turn: Math.random() * 9, size: 0.035 + Math.random() * 0.035 });
  }

  #puff({ x, y }) {
    if (this.#steam.length > 30) return;
    this.#steam.push({ x: x + (Math.random() - 0.5) * 0.2, y: y + 0.1, vx: (Math.random() - 0.5) * 0.7, age: 0, r: 0.13 + Math.random() * 0.12, side: Math.random() < 0.5 ? -1 : 1 });
  }

  #bang(at) {
    this.#bangs ??= new BangArt(this.over);
    this.#bangs.add(at);
  }

  /** Something falls to ash in a burst of sparks. */
  #collapse({ x, y }) {
    for (let i = 0; i < 26; i++) this.#spark(x + (Math.random() - 0.5) * 0.9, y + (Math.random() - 0.5) * 0.9, 1 + Math.random() * 3.5);
  }

  /** Something bursts into pieces of its shell, and what was in it splatters the page. */
  #burst({ x, y, smash: r, color = 0xf08a24 }) {
    const shell = new THREE.Color(color);
    const count = Math.min(26, 10 + Math.round(r * 14));
    for (let i = 0; i < count && this.#chunks.length < 160; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const v = (2.5 + Math.random() * 6) * Math.sqrt(r + 0.4);
      const out = Math.random() * r * 0.8;
      this.#chunks.push({ x: x + Math.cos(a) * out, y: y + Math.sin(a) * out, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2.5, turn: a, spin: (Math.random() - 0.5) * 16, age: 0, life: 0.8 + Math.random() * 0.6, size: r * (0.22 + 0.25 * Math.random()), color: shell });
    }
    emit('splat', { x, y, size: Math.min(1.6, r * 1.5), color });
  }

  #draw() {
    const { strokes } = this;
    strokes.begin();
    for (const { x, y, turn, age, life, size, color } of this.#chunks) {
      const left = Math.min(1, (life - age) * 5);
      const curve = Array.from({ length: 6 }, (_, i) => turn + (i / 5 - 0.5) * 1.5).map((a) => ({ x: x + (Math.cos(a) - Math.cos(turn)) * size * 1.4, y: y + (Math.sin(a) - Math.sin(turn)) * size * 1.4 }));
      strokes.line(curve, () => (size * 0.5 + 0.1) * left, BLACK);
      strokes.line(curve, () => size * 0.5 * left, color);
    }
    for (const { x, y, vx, vy, age, life, size } of this.#sparks) {
      const thin = 1 - (age / life) ** 2;
      const tail = { x: x - vx * 0.035, y: y - vy * 0.035 };
      strokes.line([tail, { x, y }], () => size * 1.9 * thin, BLACK);
      strokes.line([tail, { x, y }], () => size * thin, age < life * 0.5 ? GLOW : EMBER);
    }
    for (const { x, y, age, r, side } of this.#steam) {
      // Like a puff of dust, but with some of the water's blue in it.
      const t = age / STEAM;
      const far = r * (0.6 + 1.1 * t);
      const curl = Array.from({ length: 13 }, (_, i) => {
        const a = 0.4 + t * 1.6 + (i / 12) * 4.4;
        return { x: x + Math.cos(a) * far * side, y: y + Math.sin(a) * far };
      });
      const width = 0.055 * (1 - t) ** 0.6;
      strokes.line(curl, (k) => width * (0.4 + 0.6 * k), BLACK);
      strokes.line(curl, (k) => width * 0.45 * (0.4 + 0.6 * k), DAMP);
    }
    strokes.end();
  }

  dispose() {
    this.#stopListening();
    this.flames.dispose();
    this.burnt?.dispose();
    this.strokes.dispose();
    this.#bangs?.dispose();
    this.over.removeFromParent();
  }
}

/** The outline of a part of the page that can burn, where the rest can't. */
function looseSheet({ left, bottom, cols, rows }) {
  const [right, top] = [left + cols * CELL, bottom + rows * CELL];
  const fold = 0.9;
  const sheet = new THREE.Group();
  const add = (points, width, closed) => {
    const line = subdivide(points, 0.5, closed);
    const mesh = new THREE.Mesh(lineGeometry(line, width, { closed }), lineMaterial(INK));
    mesh.position.z = -6;
    sheet.add(mesh);
  };
  add([{ x: left, y: bottom }, { x: right, y: bottom }, { x: right, y: top - fold }, { x: right - fold, y: top }, { x: left, y: top }], 0.05, true);
  add([{ x: right - fold, y: top }, { x: right - fold, y: top - fold }, { x: right, y: top - fold }], 0.04, false);
  return sheet;
}

/** A few pencil stubs, stacked to burn. */
function woodpile({ x, y, w }) {
  const pile = new THREE.Group();
  const stub = (cx, cy, length, angle, z) => {
    const h = 0.11;
    const tip = 0.2;
    const l = length / 2;
    const body = outlinedShape([[-l, -h], [l - tip, -h], [l, 0], [l - tip, h], [-l, h]].map(([px, py]) => ({ x: px, y: py })), WOOD, { movable: true, line: 0.09, inner: 0.04, gap: 0.09 });
    body.position.set(cx, cy, z);
    body.rotation.z = angle;
    pile.add(body);
  };
  stub(-w * 0.08, 0.13, w * 0.95, 0.06, 0);
  stub(w * 0.06, 0.24, w * 0.8, 2.75, 0.05);
  stub(0, 0.3, w * 0.7, 0.62, 0.1);
  pile.position.set(x, y, 0.8);
  return pile;
}
