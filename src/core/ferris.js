import * as THREE from 'three';
import { inset, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK, STEEL } from '../art/palette.js';
import { nailArt } from './swing.js';

const WHEEL_WEIGHS = 120; // kilograms, all of it in the rim
const GONDOLA = { w: 2.3, thick: 0.3, side: 0.55, hang: 1.9, density: 22 };
const COLORS = [APPLE, 0x4f8fd8, DOOR, 0x4fae4a, 0xff8fc0, 0x9a8fd0];

/**
 * A Ferris wheel without a motor: { x, y, r, seats, calm, angle }, with its axle at (x, y). The gondolas hang from the rim, and
 * the heaviest one goes down. Only they touch anything. `calm` is how much the wheel is slowed down.
 */
export class FerrisWheel {
  constructor({ x, y, r, seats = 6, calm = 0.9, angle = -Math.PI / 2 }, { RAPIER, world, physics }) {
    this.physics = physics;
    const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const at = Array.from({ length: seats }, (_, i) => angle + (i / seats) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r }));

    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setAngularDamping(calm).setCanSleep(false)
      .setAdditionalMassProperties(WHEEL_WEIGHS, { x: 0, y: 0 }, WHEEL_WEIGHS * r * r));
    world.createImpulseJoint(RAPIER.JointData.revolute({ x, y }, { x: 0, y: 0 }), fixed, body, true);
    const rim = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r }));
    const art = new THREE.Group();
    const line = (points, width, color, z, closed = false) => {
      const mesh = new THREE.Mesh(lineGeometry(points, width, { closed }), lineMaterial(color));
      mesh.position.z = z;
      art.add(mesh);
    };
    for (const [width, color, z] of [[0.24, INK, 0], [0.1, STEEL, 0.01]]) {
      line(rim, width, color, z, true);
      line(rim.map((p) => ({ x: p.x * 0.86, y: p.y * 0.86 })), width * 0.6, color, z, true);
      for (const p of at) line([{ x: 0, y: 0 }, p], width * 0.7, color, z);
    }
    // Bulbs along the rim.
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * Math.PI * 2;
      line([{ x: Math.cos(t) * r * 0.93, y: Math.sin(t) * r * 0.93 }], 0.2, COLORS[i % COLORS.length], 0.02);
    }
    art.position.z = -1;
    physics.track(body, art);

    const { w, thick, side, hang, density } = GONDOLA;
    const [a, floor] = [w / 2, -hang];
    const outline = [[-a, floor], [a, floor], [a, floor + side], [a - 0.2, floor + side], [a - 0.2, floor + thick], [-a + 0.2, floor + thick], [-a + 0.2, floor + side], [-a, floor + side]].map(([px, py]) => ({ x: px, y: py }));
    /** The wheel first and then its gondolas, as { body, outline, art, home }. */
    this.parts = [{ body, outline: rim, art, home: { x, y } }];
    at.forEach((p, i) => {
      const home = { x: x + p.x, y: y + p.y };
      const seat = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(home.x, home.y).setAngularDamping(2.5).setCcdEnabled(true).setCanSleep(false));
      const part = (cx, cy, hx, hy) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy).setTranslation(cx, cy).setDensity(density).setFriction(0.9), seat);
      part(0, floor + thick / 2, a, thick / 2);
      for (const s of [-1, 1]) part(s * (a - 0.1), floor + side / 2, 0.1, side / 2);
      world.createImpulseJoint(RAPIER.JointData.revolute(p, { x: 0, y: 0 }), body, seat, true);
      const drawn = outlinedShape(inset(outline, 0.06), COLORS[i % COLORS.length], { movable: true, line: 0.12, inner: 0.045, gap: 0.1 });
      for (const [width, color, z] of [[0.12, INK, -0.02], [0.045, STEEL, -0.01]]) {
        for (const s of [-1, 1]) {
          const mesh = new THREE.Mesh(lineGeometry([{ x: 0, y: 0 }, { x: s * (a - 0.1), y: floor + side }], width), lineMaterial(color));
          mesh.position.z = z;
          drawn.add(mesh);
        }
      }
      drawn.position.z = 1;
      physics.track(seat, drawn);
      this.parts.push({ body: seat, outline, art: drawn, home });
    });
    this.nail = nailArt(x, y);
  }

  reset() {
    for (const { body, home } of this.parts) this.physics.place(body, home);
  }
}
