import * as THREE from 'three';
import { lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { INK, STEEL, WOOD } from '../art/palette.js';

const LINE = 0.14;
const SEAT = { thickness: 0.24, density: 45 };
const WRECKER_DENSITY = 70; // one of 0.9 m weighs about 180 kg
const SIDES = 40;

/**
 * Something heavy that hangs from a nail in the page: { x, y, length, angle }, with the nail at (x, y).
 * With `seat: 2.4` it is a plank of that width to stand and swing on, and with `r: 0.9` a wrecking ball.
 * It starts at an angle in radians from hanging straight down. Its ropes don't bend, and nothing touches them.
 */
export class Swing {
  constructor({ x, y, length, seat = 0, r = 0, angle = 0 }, { RAPIER, world, physics }) {
    this.physics = physics;
    this.home = { x, y, angle };
    // The nail is the origin of the body, so its place never changes.
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setRotation(angle).setCcdEnabled(true).setAngularDamping(0.06));
    const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createImpulseJoint(RAPIER.JointData.revolute({ x, y }, { x: 0, y: 0 }), fixed, this.body, true);

    const half = SEAT.thickness / 2;
    this.outline = r
      ? Array.from({ length: SIDES }, (_, i) => (i / SIDES) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r - length }))
      : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (a * seat) / 2, y: b * half - length }));
    const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(this.outline.flatMap((p) => [p.x, p.y])));
    world.createCollider(hull.setDensity(r ? WRECKER_DENSITY : SEAT.density).setFriction(r ? 0.5 : 0.9), this.body);
    this.material = r ? 'stone' : 'plank';

    this.art = new THREE.Group();
    const rope = (to, width, color, z) => {
      const mesh = new THREE.Mesh(lineGeometry([{ x: 0, y: 0 }, to], width), lineMaterial(color));
      mesh.position.z = z;
      this.art.add(mesh);
    };
    const ends = r ? [{ x: 0, y: -length + r }] : [-1, 1].map((side) => ({ x: side * (seat / 2 - 0.2), y: -length }));
    for (const end of ends) {
      rope(end, r ? 0.16 : 0.12, INK, -0.02);
      rope(end, r ? 0.06 : 0.045, r ? STEEL : WOOD, -0.01);
    }
    const middle = this.outline.reduce((sum, p) => ({ x: sum.x + p.x / this.outline.length, y: sum.y + p.y / this.outline.length }), { x: 0, y: 0 });
    const shrink = (p) => {
      const [dx, dy] = [p.x - middle.x, p.y - middle.y];
      if (r) return { x: middle.x + dx * (1 - LINE / 2 / r), y: middle.y + dy * (1 - LINE / 2 / r) };
      return { x: p.x - Math.sign(dx) * (LINE / 2), y: p.y - Math.sign(dy) * (LINE / 2) };
    };
    this.art.add(outlinedShape(this.outline.map(shrink), r ? STEEL : WOOD, { movable: true, line: LINE, inner: 0.045, gap: r ? 0.16 : 0.08 }));
    if (r) {
      const light = Array.from({ length: 7 }, (_, i) => 2 + i * 0.15).map((t) => ({ x: Math.cos(t) * r * 0.66, y: Math.sin(t) * r * 0.66 - length }));
      const shine = new THREE.Mesh(lineGeometry(light, 0.08), lineMaterial(0xffffff));
      shine.position.z = 0.03;
      this.art.add(shine);
    }
    this.art.position.z = 1;
    physics.track(this.body, this.art);
    this.nail = nailArt(x, y);
  }

  reset() {
    this.physics.place(this.body, this.home);
  }
}

/** The head of a nail in the page, which something hangs from or turns on. */
export function nailArt(x, y) {
  const nail = new THREE.Group();
  for (const [width, color, z] of [[0.34, INK, 0], [0.18, STEEL, 0.01]]) {
    const mesh = new THREE.Mesh(lineGeometry([{ x: 0, y: 0 }], width), lineMaterial(color));
    mesh.position.z = z;
    nail.add(mesh);
  }
  nail.position.set(x, y, 1.1);
  return nail;
}
