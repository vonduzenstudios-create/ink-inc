import * as THREE from 'three';
import { capArt, wreathArt } from '../art/holiday.js';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK } from '../art/palette.js';
import { eggSign } from './easter/eggArt.js';
import { emit } from './events.js';

const WIDTH = 1.3;
const HEIGHT = 2.3;
const OPEN_WITHIN = 3.2; // the door opens as the player comes this near
const SWING = 9;
const DARK = 0x2a2d38;

/** The way out of a level. (x, y) is the middle of the doorstep. */
export class ExitDoor {
  group = new THREE.Group();
  #leaf = new THREE.Group();
  #open = 0; // 0 is shut, 1 is wide open
  #shutting = false;
  #isOpen = false; // or on its way there
  #lock = null;

  /**
   * @param locked whether it needs something before it opens. See `locked` below.
   * @param wants what that is: an `apple` or an `egg`, for its padlock
   * @param festive whether it has a wreath, and snow on top if it is `snowy`
   */
  constructor({ x, y }, { locked = false, wants = 'apple', festive = false, snowy = true } = {}) {
    this.locked = locked;
    this.x = x;
    this.y = y;
    this.group.position.set(x, y, 0);

    const doorway = box(-WIDTH / 2, 0, WIDTH, HEIGHT);
    this.group.add(outlinedShape(doorway, DOOR, { fill: DARK, line: 0.16, inner: 0.05, gap: 0.16 }));
    this.group.children[0].position.z = -1;

    // The leaf hangs on its left edge and swings by narrowing, like a paper cut-out.
    const leaf = outlinedShape(box(0, 0, WIDTH, HEIGHT), DOOR, { movable: true, line: 0.15, inner: 0.05, gap: 0.18 });
    const knob = Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12) * Math.PI * 2;
      return { x: WIDTH - 0.32 + Math.cos(t) * 0.06, y: HEIGHT * 0.46 + Math.sin(t) * 0.06 };
    });
    const knobArt = new THREE.Mesh(lineGeometry(knob, 0.06), lineMaterial(INK));
    knobArt.position.z = 0.03;
    leaf.add(knobArt);
    if (festive) {
      const wreath = wreathArt();
      wreath.position.set(WIDTH / 2, HEIGHT * 0.7, 0.05);
      if (!locked) leaf.add(wreath);
      if (snowy) this.group.add(capArt(-WIDTH / 2 - 0.12, WIDTH / 2 + 0.12, HEIGHT + 0.05));
    }
    this.#leaf.add(leaf);
    this.#leaf.position.x = -WIDTH / 2;
    this.group.add(this.#leaf);
    if (locked) {
      this.#lock = padlock(wants);
      this.group.add(this.#lock);
    }
    this.#pose();
  }

  /** True if someone with their feet at this point is in the doorway, on foot or riding through. */
  contains({ x, y }) {
    return !this.locked && Math.abs(x - this.x) < WIDTH * 0.35 && y > this.y - 0.2 && y < this.y + 1.5;
  }

  get isShut() {
    return this.#open < 0.02;
  }

  /** Close the door behind the player. */
  shut() {
    this.#shutting = true;
  }

  reset() {
    this.#shutting = this.#isOpen = false;
    this.#open = 0;
    this.#pose();
  }

  update(dt, player) {
    const near = Math.hypot(player.x - this.x, player.y - this.y - 0.8) < OPEN_WITHIN;
    const goal = near && !this.#shutting && !this.locked ? 1 : 0;
    if (Boolean(goal) !== this.#isOpen) {
      this.#isOpen = Boolean(goal);
      emit('door', { isOpen: this.#isOpen, x: this.x, y: this.y });
    }
    this.#open += (goal - this.#open) * (1 - Math.exp(-dt * SWING));
    if (this.#lock) this.#lock.visible = this.locked;
    this.#pose();
  }

  #pose() {
    this.#leaf.scale.x = 1 - this.#open * 0.82;
    // Shut behind the player, the leaf covers them.
    this.#leaf.position.z = this.#shutting ? 4 : 0;
  }
}

/** It hangs on the middle of the door, with an apple or an egg on it to say what it wants. */
function padlock(wants) {
  const group = new THREE.Group();
  const add = (geometry, color, z) => {
    const mesh = new THREE.Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    group.add(mesh);
  };
  const arc = (r, from, to, cy) =>
    Array.from({ length: 17 }, (_, i) => {
      const t = from + ((to - from) * i) / 16;
      return { x: Math.cos(t) * r, y: cy + Math.sin(t) * r };
    });
  add(lineGeometry([{ x: 0.24, y: 0.3 }, ...arc(0.24, 0, Math.PI, 0.42), { x: -0.24, y: 0.3 }], 0.09), INK, 0);
  group.add(outlinedShape(box(-0.4, -0.42, 0.8, 0.74), DOOR, { fill: 0xffffff, line: 0.1, inner: 0.03, gap: 0.09 }));
  group.position.set(0, HEIGHT * 0.5, 0.5);
  if (wants === 'egg') {
    const egg = eggSign(0.16, 0xff8fc0);
    egg.position.set(0, -0.06, 0.03);
    group.add(egg);
    return group;
  }
  const apple = arc(0.17, 0, Math.PI * 2, -0.08).slice(1);
  add(fillGeometry(apple), APPLE, 0.03);
  add(lineGeometry(apple, 0.05, { closed: true }), INK, 0.04);
  add(lineGeometry([{ x: 0, y: 0.06 }, { x: 0.05, y: 0.18 }], 0.05), INK, 0.04);
  return group;
}

const box = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
