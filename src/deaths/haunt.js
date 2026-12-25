import * as THREE from 'three';
import { INK } from '../art/palette.js';
import { Figure } from '../player/figure.js';
import { build, mix, smooth } from '../player/poses.js';
import { Puffs } from '../player/puffs.js';

const DEPTH = 5.9; // over the dark, like what haunts the page
const RISES = 0.35; // seconds until their ghost leaves
const LIFE = 1.25; // and how long that can be seen
const BLACK = new THREE.Color(INK);
const SHEET = new THREE.Color(0xf4f0ff);

const frozen = build({ hipX: -0.06, hipY: 0.72, lean: -0.22, bend: -0.12, nod: -0.4, near: [0.22, 0.05], far: [-0.2, 0.05], nearArm: { x: 0.36, y: 1.5 }, farArm: { x: -0.3, y: 1.52 } });

/** Scared to death: they throw up their hands, their lines go pale and fall apart, and a small ghost of them floats away. */
export class Haunt {
  constructor({ root, feet, pose, turn, getLook }) {
    this.root = root;
    this.feet = { ...feet };
    this.pose = pose ?? frozen;
    this.turn = turn;
    this.age = 0;
    this.figure = new Figure(getLook);
    this.figure.mesh.position.set(feet.x, feet.y, DEPTH);
    this.puffs = new Puffs();
    this.puffs.mesh.position.z = DEPTH;
    root.add(this.figure.mesh, this.puffs.mesh);
  }

  update(dt) {
    const before = this.age;
    this.age += dt;
    if (before < RISES && this.age >= RISES) this.puffs.burst(this.feet.x, this.feet.y + 0.8, 0.8);
    this.puffs.update(dt);
    const { figure, age } = this;
    const shake = Math.sin(age * 70) * 0.05 * Math.max(0, 1 - age / RISES);
    const pose = mix(this.pose, frozen, smooth(age / 0.12));
    if (age < RISES + 0.12) figure.draw({ ...pose, nod: pose.nod + shake }, this.turn, age, { face: 1, ink: age > RISES ? () => 1 - (age - RISES) / 0.12 : null });
    else figure.strokes.begin();
    this.#ghost((age - RISES) / LIFE);
    figure.strokes.end();
  }

  #ghost(t) {
    if (t <= 0 || t >= 1) return;
    const { strokes } = this.figure;
    const thin = (1 - smooth((t - 0.6) / 0.4)) * smooth(t / 0.1);
    const x = Math.sin(t * 9) * 0.16;
    const y = 0.9 + t * 2.4;
    const place = ([px, py]) => ({ x: x + px * 0.36, y: y + py * 0.36 });
    const body = [...Array.from({ length: 11 }, (_, i) => (i / 10) * Math.PI).map((a) => [Math.cos(a) * 0.8, 0.4 + Math.sin(a) * 0.8]), [-0.95, -0.9], [-0.5, -0.6 + 0.1 * Math.sin(t * 30)], [0, -1], [0.5, -0.6 - 0.1 * Math.sin(t * 30)], [0.95, -0.9]].map(place);
    strokes.line(body, () => 0.09 * thin, BLACK, true);
    for (const [up, wide] of [[0.75, 0.3], [0.35, 0.5], [-0.05, 0.6], [-0.4, 0.62]]) strokes.line([place([-wide, up]), place([wide, up])], () => 0.2 * thin, SHEET);
    for (const side of [-1, 1]) strokes.line([place([side * 0.28, 0.5]), place([side * 0.28, 0.3])], () => 0.075 * thin, BLACK);
    const halo = Array.from({ length: 15 }, (_, i) => (i / 14) * Math.PI * 2).map((a) => place([Math.cos(a) * 0.55, 1.62 + Math.sin(a) * 0.16]));
    strokes.line(halo, () => 0.07 * thin, BLACK, true);
  }

  get done() {
    return this.age > RISES + LIFE;
  }

  dispose() {
    this.figure.dispose();
    this.puffs.dispose();
  }
}
