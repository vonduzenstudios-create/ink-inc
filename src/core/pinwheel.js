import * as THREE from 'three';
import { inset, outlinedShape } from '../art/lines.js';
import { nailArt } from './swing.js';

const DENSITY = 8;
const BLADES = 4;
const COLOR = 0x4f8fd8;

/**
 * A pinwheel on a nail in the page: { x, y, r }. Wind from anywhere turns it the same
 * way, and what falls on one side of it, such as painted water, turns it too.
 */
export class Pinwheel {
  constructor({ x, y, r, color = COLOR }, { RAPIER, world, physics }) {
    this.physics = physics;
    this.home = { x, y };
    this.vane = r; // the wind turns it by that, see weather.js
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCcdEnabled(true).setAngularDamping(0.25));
    const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createImpulseJoint(RAPIER.JointData.revolute({ x, y }, { x: 0, y: 0 }), fixed, this.body, true);
    const at = (far, t) => ({ x: Math.cos(t) * far * r, y: Math.sin(t) * far * r });
    this.outline = [];
    for (let i = 0; i < BLADES; i++) {
      const t = (i / BLADES) * Math.PI * 2;
      const blade = [at(1, t), at(0.74, t + 0.62), at(0.17, t + Math.PI / 2)];
      this.outline.push(...blade);
      const hull = RAPIER.ColliderDesc.convexHull(new Float32Array([{ x: 0, y: 0 }, at(0.17, t), ...blade].flatMap((p) => [p.x, p.y])));
      world.createCollider(hull.setDensity(DENSITY).setFriction(0.5), this.body);
    }
    this.art = outlinedShape(inset(this.outline, 0.06), color, { movable: true, line: 0.12, inner: 0.045, gap: 0.12 });
    this.art.position.z = 1;
    physics.track(this.body, this.art);
    this.nail = nailArt(x, y);
  }

  reset() {
    this.physics.place(this.body, this.home);
  }
}
