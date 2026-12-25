import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { INK } from '../art/palette.js';
import { emit } from './events.js';

const SWALLOWS = 0.75; // share of its radius at which something is gone
const DEADLY = 0.95; // and at which the player is
const DEPTH = 2.2; // in front of what falls in
const ARMS = 5;
const COLORS = [0xb06fd8, 0x4f8fd8, 0xff8fc0, 0xf2b632];

/**
 * A black hole: { x, y, r, pull, reach }. It draws in everything loose from as far as `reach` (gravity.js), and nothing that falls in
 * comes out again. Ink that touches it is gone too.
 */
export class BlackHole {
  group = new THREE.Group();
  #swallowed = [];
  #disc = new THREE.Group();
  #ring;

  constructor(spec, { RAPIER, world, physics }) {
    Object.assign(this, spec);
    this.physics = physics;
    const { x, y, r } = spec;
    // Like coffee: the pen stops at it, and nothing drawn survives in it.
    this.collider = world.createCollider(RAPIER.ColliderDesc.ball(r * SWALLOWS).setTranslation(x, y).setSensor(true), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()));

    const add = (parent, geometry, color, z) => {
      const mesh = new THREE.Mesh(geometry, lineMaterial(color));
      mesh.position.z = z;
      parent.add(mesh);
    };
    // Light that winds itself into it.
    for (let i = 0; i < ARMS; i++) {
      const start = (i / ARMS) * Math.PI * 2;
      const arm = (from, to) => Array.from({ length: 30 }, (_, k) => k / 29).map((t) => {
        const far = r * (from + (to - from) * t);
        const at = start + 2.3 * Math.log(far / r + 0.4);
        return { x: Math.cos(at) * far, y: Math.sin(at) * far };
      });
      add(this.#disc, lineGeometry(arm(0.9, 2.3), 0.3), INK, 0);
      add(this.#disc, lineGeometry(arm(0.9, 2.24), 0.17), COLORS[i % COLORS.length], 0.01);
      add(this.#disc, lineGeometry(arm(1.25, 1.9).map((p) => ({ x: p.x * Math.cos(0.5) - p.y * Math.sin(0.5), y: p.x * Math.sin(0.5) + p.y * Math.cos(0.5) })), 0.07), COLORS[(i + 1) % COLORS.length], 0.01);
    }
    this.#disc.position.z = -DEPTH - 1.5;
    const middle = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: 0x08070d }));
    this.#ring = new THREE.Group();
    const edge = (far) => Array.from({ length: 60 }, (_, i) => (i / 60) * Math.PI * 2).map((t) => ({ x: Math.cos(t) * far, y: Math.sin(t) * far }));
    add(this.#ring, lineGeometry(edge(r), 0.2, { closed: true }), INK, 0.01);
    add(this.#ring, lineGeometry(edge(r * 0.97), 0.08, { closed: true }), 0xf2b632, 0.02);
    this.group.add(this.#disc, middle, this.#ring);
    this.group.position.set(x, y, DEPTH);
  }

  /** Whether the player, with the middle of their body here, has fallen in. */
  holds(at) {
    return Math.hypot(at.x - this.x, at.y - this.y) < this.r * DEADLY;
  }

  /** One step, after the physics: what has come too near is gone. */
  update(movers) {
    const { x, y, r } = this;
    for (const { body, gone } of movers) {
      if (gone || !body.isEnabled() || !body.isDynamic()) continue;
      const at = body.worldCom();
      if (Math.hypot(at.x - x, at.y - y) > r * SWALLOWS) continue;
      this.physics.place(body, { x, y });
      body.setEnabled(false);
      this.#swallowed.push(body);
      emit('sound', { name: 'dissolve', x, y });
    }
  }

  /** dt is game time. Things get smaller as they fall in, which is read off the artwork, as replays move that too. */
  render(dt, movers) {
    this.#disc.rotation.z += dt * 0.9;
    const { x, y, r } = this;
    for (const { art, gone } of movers) {
      if (gone) continue;
      const share = Math.hypot(art.position.x - x, art.position.y - y) / (r * 1.7);
      const size = Math.min(1, Math.max(0.001, share));
      if (share < 1 || art.userData.shrunk) art.scale.setScalar(size);
      art.userData.shrunk = share < 1;
    }
  }

  /** Before everything is put back where it was. */
  reset() {
    for (const body of this.#swallowed) if (body.isValid()) body.setEnabled(true);
    this.#swallowed = [];
  }
}
