import { Group } from 'three';
import { outlinedShape } from '../art/lines.js';
import { DOOR, INK } from '../art/palette.js';
import { emit } from '../core/events.js';
import { BONES } from '../player/poses.js';
import { brush, ring, shape } from './parts.js';

const NEAR = { x: 0.9, y: 1.3 };
const GLASS = 0xcfeafb;

/** A brass diving helmet around (0, 0), for a head of radius r. With `worn` its glass lets the face show. */
export function helmetArt(r = BONES.head, { worn = false } = {}) {
  const group = new Group();
  const { line, fill } = brush(group);
  const out = r * 1.42;
  const base = [[-out * 0.95, -out * 1.02], [out * 0.95, -out * 1.02], [out * 0.8, -out * 0.62], [-out * 0.8, -out * 0.62]];
  if (worn) {
    line(ring(0, 0, out), 0.15, INK, 0, true);
    line(ring(0, 0, out), 0.075, DOOR, 0.01, true);
  } else {
    group.add(outlinedShape(shape(ring(0, 0, out)), DOOR, { movable: true, line: 0.11, inner: 0.03, gap: 0.09 }));
    fill(ring(0, 0, r * 0.82), GLASS, 0.03);
    line(ring(0, 0, r * 0.82), 0.07, INK, 0.04, true);
    line([[-r * 0.4, r * 0.1], [-r * 0.12, r * 0.45]], 0.05, 0xffffff, 0.05);
  }
  fill(base, DOOR, 0.05);
  line(base, 0.07, INK, 0.06, true);
  for (const k of [-0.55, 0, 0.55]) line([[k * out, -out * 0.82]], 0.06, INK, 0.07);
  line([[0, out * 1.02], [0, out * 1.2]], 0.14, INK, 0.02);
  return group;
}

/** A diving helmet to pick up: { x, y }. Whoever wears it can walk and swim under water, for good. */
export class Helmet {
  group = new Group();
  #time = 0;

  constructor({ x, y }) {
    Object.assign(this, { x, y, isTaken: false });
    this.group.add(helmetArt(0.34));
    this.group.position.set(x, y, 1.4);
    this.scenery = [this.group];
  }

  isNear({ x, y }) {
    return Math.abs(x - this.x) < NEAR.x && Math.abs(y - this.y) < NEAR.y;
  }

  take() {
    if (this.isTaken) return;
    this.isTaken = true;
    emit('key', { x: this.x, y: this.y });
  }

  render(dt) {
    this.#time += dt;
    this.group.visible = !this.isTaken;
    this.group.position.y = this.y + 0.08 * Math.sin(this.#time * 2.2);
    this.group.rotation.z = 0.07 * Math.sin(this.#time * 1.6);
  }

  reset() {
    this.isTaken = false;
  }
}
