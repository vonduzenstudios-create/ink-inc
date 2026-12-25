import { Group, Mesh } from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../../art/lines.js';
import { INK } from '../../art/palette.js';

const SHY = 4.6; // metres that it lets the player come near
const FAST = 8.5; // metres per second
const HOP = 2.2; // metres from one landing to the next
const FUR = 0xc9b7a4;

/** Sitting on (0, 0), looking to the right. */
const BODY = [[-0.62, 0], [0.42, 0], [0.5, 0.1], [0.34, 0.2], [0.4, 0.55], [0.74, 0.66], [0.8, 0.84], [0.6, 1.02], [0.44, 1.06], [0.4, 1.62], [0.24, 1.66], [0.18, 1.12], [0.04, 1.58], [-0.12, 1.52], [0.04, 0.98], [-0.05, 0.8], [-0.45, 0.72], [-0.72, 0.4], [-0.74, 0.14]];

/**
 * A white rabbit that runs ahead along `path`, a list of [x, y] places on the ground, whenever the player comes near. At the
 * last one it is gone. It is only a picture, which shows the way.
 */
export class Rabbit {
  art = new Group();
  #i = 0; // where it sits, or goes to
  #way = 1; // share of the way there
  #time = 0;

  constructor({ path }) {
    this.path = path.map(([x, y]) => ({ x, y }));
    this.art.add(...outlinedShape(BODY.map(([x, y]) => ({ x, y })), FUR, { fill: 0xffffff, movable: true, line: 0.1, inner: 0.035, gap: 0.1 }).children);
    const line = (points, width, color) => {
      const mesh = new Mesh(lineGeometry(points.map(([x, y]) => ({ x, y })), width), lineMaterial(color));
      mesh.position.z = 0.03;
      this.art.add(mesh);
    };
    line([[0.52, 0.84]], 0.1, INK);
    line([[-0.72, 0.2]], 0.36, INK);
    line([[-0.72, 0.2]], 0.24, 0xffffff);
    line([[-0.35, 0.1], [-0.2, 0.42], [-0.42, 0.55]], 0.05, FUR);
    line([[0.3, 1.2], [0.32, 1.5]], 0.07, 0xff8fc0);
    this.reset();
  }

  get isGone() {
    return this.#i >= this.path.length - 1 && this.#way >= 1;
  }

  /** Go on at once from wherever the player at a point would have scared it. For jumps in a replay. */
  notice(player) {
    while (this.#i < this.path.length - 1 && this.#isNear(player)) this.#i++;
    this.#way = 1;
  }

  #isNear(player) {
    const { x, y } = this.path[this.#i];
    return Math.hypot(player.x - x, player.y - y - 0.8) < SHY;
  }

  update(dt, player) {
    this.#time += dt;
    if (this.#way >= 1 && this.#i < this.path.length - 1 && this.#isNear(player)) {
      this.#i++;
      this.#way = 0;
    }
    const to = this.path[this.#i];
    const from = this.path[Math.max(0, this.#i - 1)];
    const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    this.#way = Math.min(1, this.#way + (FAST * dt) / long);
    const hops = Math.max(1, Math.round(long / HOP));
    const t = this.#way;
    const phase = (t * hops) % 1;
    const isMoving = t < 1;
    const up = isMoving ? Math.sin(phase * Math.PI) * 0.9 : 0;
    const side = isMoving ? Math.sign(to.x - from.x) || 1 : Math.sign(player.x - to.x) || 1;
    this.art.position.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t + up, 0.5);
    this.art.rotation.z = isMoving ? side * Math.cos(phase * Math.PI) * 0.35 : 0;
    this.art.scale.set(side, 1 + (isMoving ? 0 : 0.03 * Math.sin(this.#time * 9)), 1);
    this.art.visible = !this.isGone;
  }

  reset() {
    this.#i = 0;
    this.#way = 1;
    this.art.visible = true;
    this.art.position.set(this.path[0].x, this.path[0].y, 0.5);
  }
}
