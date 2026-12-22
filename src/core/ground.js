import * as THREE from 'three';
import { signedArea } from '../ink/geometry.js';
import { areaFrom, boundsOf, brushArea, ringsOf, seamed } from './clip.js';
import { emit } from './events.js';
import { GroundArt, looseArt, permanentArt } from './groundArt.js';
import { Terrain } from './terrain.js';

const FRICTION = 0.9;
const LOOSE_FRICTION = 0.7;
const LOOSE_DENSITY = 45; // kg per square metre, which sinks in water
const LOST = 25; // metres below the page at which a loose piece stops falling

/**
 * The walls and floors of a level. Parts of them can be erased, which leaves real holes, and
 * pieces that come loose fall. What can be erased is worked out in terrain.js.
 */
export class Ground {
  /** What is left now: [{ points, color }], one outline for each piece. The list itself stays the same. */
  solids = [];
  #physics;
  #root;
  #movers;
  #terrain;
  #built; // for each part of the terrain: { art, body, colliders }
  #loose = [];
  #stale = []; // colliders to take away after the next step
  #bottom;

  /** @param movers the level's list of what can move, which loose pieces are added to */
  constructor(data, { RAPIER, world, physics, root, movers }) {
    this.#physics = { RAPIER, world, physics };
    this.#root = root;
    this.#movers = movers;
    this.#bottom = data.bounds.bottom - LOST;
    this.#terrain = new Terrain(data);
    this.#built = new Map(this.#terrain.parts.map((part) => {
      const art = new GroundArt(part.points, part.color, data.thorns);
      root.add(art.group);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      return [part, { art, body, colliders: this.#collide(body, [[part.points]]) }];
    }));
    for (const { area, color } of this.#terrain.permanent) root.add(permanentArt(area, color));
    this.#list();
  }

  /** How many square metres a brush of this width would erase on its way along these points. */
  sizeUnder(points, width) {
    return this.#terrain.sizeUnder(points, width);
  }

  /** True if there is ground at a point. */
  holds(point) {
    return this.#terrain.holds(point);
  }

  /**
   * Erase what a brush of this width covers on its way along these points. Bodies fall through
   * the hole after the next physics step, or after settle().
   */
  erase(points, width) {
    const changes = this.#terrain.erase(points, width);
    if (!changes.length) return;
    for (const { part, gone, loose } of changes) {
      const built = this.#built.get(part);
      built.art.cut(part.pieces, gone);
      this.#stale.push(...built.colliders);
      built.colliders = this.#collide(built.body, part.pieces.map(ringsOf));
      for (const piece of loose) this.#drop(piece, part.color);
    }
    this.#changed(boundsOf([...brushArea(points, width), ...changes.flatMap(({ gone }) => gone)]));
  }

  /** Make a piece that came loose fall. */
  #drop(piece, color) {
    const { RAPIER, world, physics } = this.#physics;
    const box = boundsOf(piece);
    const home = { x: (box.left + box.right) / 2, y: (box.bottom + box.top) / 2 };
    const rings = ringsOf(piece).map((ring) => ring.map(({ x, y }) => ({ x: x - home.x, y: y - home.y })));
    // It still lies inside the old ground, so it only starts to fall once that is gone.
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(home.x, home.y).setCcdEnabled(true));
    this.#collide(body, [rings], { density: LOOSE_DENSITY, friction: LOOSE_FRICTION });
    const art = looseArt(rings.flatMap(areaFrom), color);
    art.position.z = 1;
    this.#root.add(art);
    physics.track(body, art);
    const mover = { body, outline: seamed(rings), art };
    this.#loose.push({ mover, falls: false });
    this.#movers.push(mover);
  }

  /** Call after each physics step. */
  settle() {
    const { RAPIER, world } = this.#physics;
    for (const { mover, falls } of this.#loose) {
      if (falls && mover.body.isDynamic() && mover.body.translation().y < this.#bottom) mover.body.setBodyType(RAPIER.RigidBodyType.Fixed, false);
    }
    if (!this.#stale.length) return;
    // The old colliders stay for one step, because the engine only finds new ones after it.
    this.#clearStale();
    for (const piece of this.#loose) {
      if (piece.falls) continue;
      piece.falls = true;
      piece.mover.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    }
    world.forEachRigidBody((body) => body.isDynamic() && body.wakeUp());
  }

  #clearStale() {
    for (const collider of this.#stale) this.#physics.world.removeCollider(collider, true);
    this.#stale = [];
  }

  /** Put back everything that was erased. */
  reset() {
    const changed = this.#terrain.reset();
    if (!changed.length) return;
    for (const { mover } of this.#loose) {
      this.#physics.physics.remove(mover.body);
      mover.art.removeFromParent();
      disposeOf(mover.art);
    }
    if (this.#loose.length) this.#movers.splice(-this.#loose.length);
    this.#loose = [];
    for (const part of changed) {
      const built = this.#built.get(part);
      this.#stale.push(...built.colliders);
      built.colliders = this.#collide(built.body, [[part.points]]);
      built.art.reset();
    }
    this.#clearStale();
    this.#changed(boundsOf(changed.flatMap(({ whole }) => whole)));
  }

  dispose() {
    for (const { art } of this.#built.values()) art.dispose();
  }

  #changed(area) {
    this.#list();
    emit('ground', { solids: this.solids, area });
  }

  #list() {
    this.solids.length = 0;
    for (const { points, color, whole, pieces } of this.#terrain.parts) {
      if (pieces[0] === whole) this.solids.push({ points, color });
      else this.solids.push(...pieces.map((piece) => ({ points: seamed(ringsOf(piece)), color })));
    }
  }

  /** Solid triangles rather than a hollow outline, so nothing can get stuck inside a wall. */
  #collide(body, pieces, { density = 1, friction = FRICTION } = {}) {
    const { RAPIER, world } = this.#physics;
    return pieces.flatMap((rings) => {
      const [outline, ...holes] = rings.map((ring) => ring.map((p) => new THREE.Vector2(p.x, p.y)));
      const corners = rings.flat();
      return THREE.ShapeUtils.triangulateShape(outline, holes).flatMap((triangle) => {
        const [a, b, c] = triangle.map((i) => corners[i]);
        // Corners in a straight line can give a triangle with no area.
        if (Math.abs(signedArea([a, b, c])) < 1e-4) return [];
        return world.createCollider(RAPIER.ColliderDesc.triangle(a, b, c).setFriction(friction).setDensity(density), body);
      });
    });
  }
}

function disposeOf(art) {
  art.traverse(({ geometry, material }) => {
    geometry?.dispose();
    material?.dispose();
  });
}
