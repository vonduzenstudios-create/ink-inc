import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from '../art/lines.js';
import { APPLE, DOOR, INK, STONE } from '../art/palette.js';
import { BangArt } from '../fire/bangArt.js';
import { blast, deadlyFor } from '../fire/blast.js';
import { emit } from './events.js';

const DENSITY = 60; // kg per square metre
const SIDES = 14;
const AWAY = 0.5; // metres from where it waits at which it shows
const LOST = 12; // metres past the page's bounds at which one that hit nothing is gone

/**
 * Rocks that fall out of the sky again and again, always on the same way: { x, y, r, vx, vy, every, after }. They start at (x, y),
 * which should be out of sight, `after` seconds into the run and then `every` so many seconds, and fly straight on. Whatever one
 * hits, it goes off like a firecracker: it throws what is loose, lights what burns, and nobody survives it close by.
 */
export class Meteors {
  #list;
  #world;
  #bounds;
  #bangs;
  #time = 0;

  constructor(specs, { RAPIER, world, physics, root, bounds }) {
    this.#world = world;
    this.#bounds = bounds;
    this.#bangs = new BangArt(root);
    this.#list = specs.map((spec, k) => {
      const { x, y, r } = spec;
      const outline = Array.from({ length: SIDES }, (_, i) => {
        const t = (i / SIDES) * Math.PI * 2;
        const far = r * (1 + 0.09 * Math.sin(i * 2.6 + k));
        return { x: Math.cos(t) * far, y: Math.sin(t) * far };
      });
      // It has no weight of its own, so that it always comes down in the same place.
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setGravityScale(0).lockRotations().setCcdEnabled(true));
      world.createCollider(RAPIER.ColliderDesc.ball(r).setDensity(DENSITY), body);
      body.setEnabled(false);
      const art = meteorArt(outline, spec);
      art.visible = false;
      root.add(art);
      physics.track(body, art);
      return { spec, body, art, outline, count: 0, seen: null, mover: { body, outline, art, material: 'stone' }, place: () => physics.place(body, { x, y }) };
    });
    this.movers = this.#list.map(({ mover }) => mover);
  }

  /**
   * One step, after the physics.
   * @param things everything loose, which a bang throws
   * @param onBang called with { x, y, bang, deadly } for each that comes down
   */
  update(dt, things, onBang) {
    this.#time += dt;
    for (const one of this.#list) {
      const { spec, body } = one;
      if (body.isEnabled()) {
        const { x, y } = body.translation();
        const { left, right, bottom } = this.#bounds;
        if (this.#hits(body)) {
          const bang = spec.r * 1.6;
          this.#park(one);
          blast({ x, y }, bang, things.filter((thing) => thing.body.handle !== body.handle));
          emit('burnUp', { x, y, bang });
          onBang({ x, y, bang, deadly: deadlyFor(bang) });
        } else if (y < bottom - LOST || x < left - LOST * 3 || x > right + LOST * 3) this.#park(one);
        else body.setLinvel({ x: spec.vx, y: spec.vy }, true);
      } else if (this.#time >= (spec.after ?? 0) + one.count * spec.every) {
        one.count++;
        body.setEnabled(true);
        body.setLinvel({ x: spec.vx, y: spec.vy }, true);
        emit('sound', { name: 'rocket', x: spec.x, y: spec.y });
      }
    }
  }

  #hits(body) {
    let found = false;
    const collider = body.collider(0);
    this.#world.contactPairsWith(collider, (other) => {
      this.#world.contactPair(collider, other, (manifold) => {
        found ||= manifold.numContacts() > 0 && manifold.contactDist(0) < 0.02;
      });
    });
    return found;
  }

  #park(one) {
    one.place();
    one.body.setEnabled(false);
  }

  /** Reads everything off the artwork, which replays move too. dt is game time. */
  render(dt) {
    for (const one of this.#list) {
      const { spec, art, seen } = one;
      const { x, y } = art.position;
      const flies = Math.hypot(x - spec.x, y - spec.y) > AWAY;
      const { left, right, bottom } = this.#bounds;
      if (!flies && seen && dt > 0 && seen.y > bottom - 2 && seen.x > left - 2 && seen.x < right + 2) this.#bangs.add({ ...seen, bang: spec.r * 1.6 });
      one.seen = flies ? { x, y } : null;
      art.visible = flies;
      art.userData.flicker(dt);
    }
    this.#bangs.render(dt);
  }

  reset() {
    this.#time = 0;
    for (const one of this.#list) {
      one.count = 0;
      one.seen = null;
      this.#park(one);
    }
    this.#bangs.clear();
  }
}

/** A glowing rock with a tail of flames behind it. */
function meteorArt(outline, { r, vx, vy }) {
  const art = outlinedShape(outline, STONE, { movable: true, line: 0.14, inner: 0.05, gap: 0.12 });
  const add = (parent, geometry, color, z) => {
    const mesh = new Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    parent.add(mesh);
  };
  for (const [x, y, size] of [[0.3, 0.25, 0.2], [-0.35, -0.1, 0.26], [0.15, -0.45, 0.14]]) add(art, lineGeometry(circle(x * r, y * r, size * r), 0.05, { closed: true }), INK, 0.02);
  const back = Math.atan2(-vy, -vx);
  const tongues = [[1.25, 5.2, APPLE], [0.95, 3.8, 0xff8a3c], [0.6, 2.4, DOOR]].map(([wide, long, color], i) => {
    const flame = new Group();
    const shape = Array.from({ length: 13 }, (_, k) => k / 12).map((t) => ({ x: r * long * t, y: r * wide * (1 - t) ** 0.8 * (1 + 0.22 * Math.sin(t * 13 + i)) }));
    const points = [...shape.map(({ x, y }) => ({ x, y: -y })), ...shape.slice(0, -1).reverse()];
    add(flame, fillGeometry(points), color, 0);
    if (!i) add(flame, lineGeometry(points, 0.12, { closed: true }), INK, -0.01);
    flame.rotation.z = back;
    flame.position.z = -0.3 + i * 0.05;
    art.add(flame);
    return flame;
  });
  let time = 0;
  art.userData.flicker = (dt) => {
    time += dt;
    tongues.forEach((flame, i) => flame.scale.set(1 + 0.12 * Math.sin(time * 31 + i * 2), 1 + 0.1 * Math.sin(time * 23 + i), 1));
  };
  art.position.z = 1;
  return art;
}

const circle = (x, y, r, n = 14) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * Math.PI * 2) * r, y: y + Math.sin((i / n) * Math.PI * 2) * r }));
