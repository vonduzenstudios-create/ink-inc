import * as THREE from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { DOOR, INK } from '../art/palette.js';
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

  constructor({ x, y }) {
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
    this.#leaf.add(leaf);
    this.#leaf.position.x = -WIDTH / 2;
    this.group.add(this.#leaf);
    this.#pose();
  }

  /** True if someone with their feet at this point is in the doorway, on foot or riding through. */
  contains({ x, y }) {
    return Math.abs(x - this.x) < WIDTH * 0.35 && y > this.y - 0.2 && y < this.y + 1.5;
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
    const goal = near && !this.#shutting ? 1 : 0;
    if (Boolean(goal) !== this.#isOpen) {
      this.#isOpen = Boolean(goal);
      emit('door', { isOpen: this.#isOpen, x: this.x, y: this.y });
    }
    this.#open += (goal - this.#open) * (1 - Math.exp(-dt * SWING));
    this.#pose();
  }

  #pose() {
    this.#leaf.scale.x = 1 - this.#open * 0.82;
    // Shut behind the player, the leaf covers them.
    this.#leaf.position.z = this.#shutting ? 4 : 0;
  }
}

const box = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
