import * as THREE from 'three';
import { toLocal } from '../ink/axle.js';
import { signedArea } from '../ink/geometry.js';
import { ANGLE } from '../replay/format.js';
import {
  areaFrom, boundsOf, boxesMeet, brushArea, holdsPoint, intersect, piecesLeft, ringsOf, seamed, sizeOf, subtract,
} from './clip.js';
import { emit } from './events.js';
import { GroundArt, looseArt, permanentArt } from './groundArt.js';
import { SuperglueArt } from './superglueArt.js';
import { CRUMB, Terrain } from './terrain.js';

const FRICTION = 0.9;
const LOOSE_FRICTION = 0.7;
const LOOSE_DENSITY = 45; // kg per square metre, which sinks in water
const LOST = 25; // metres below the page at which a loose piece stops falling

/**
 * The walls and floors of a level. Parts of them can be erased, which leaves real holes, and
 * pieces that come loose fall. What can be erased is worked out in terrain.js. Loose pieces can be
 * cut further, wherever they lie.
 */
export class Ground {
  /** What is left now: [{ points, color }], one outline for each piece. The list itself stays the same. */
  solids = [];
  #physics;
  #root;
  #movers;
  #terrain;
  #built; // for each part of the terrain: { art, glue, body, colliders }, with glue only on superglued walls
  #loose = []; // { mover, piece, color, falls }, where the piece is an area around its body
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
      const glue = part.superglue ? new SuperglueArt(part.points) : null;
      if (glue) root.add(glue.group);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      return [part, { art, glue, body, colliders: this.#collide(body, [[part.points]]) }];
    }));
    for (const { area, color } of this.#terrain.permanent) root.add(permanentArt(area, color));
    this.#list();
  }

  /** How many square metres a brush of this width would erase on its way along these points. */
  sizeUnder(points, width) {
    const loose = this.#looseUnder(points, width).reduce((sum, { erased }) => sum + sizeOf(erased), 0);
    return this.#terrain.sizeUnder(points, width) + loose;
  }

  /** True if there is ground at a point. */
  holds(point) {
    return this.#terrain.holds(point);
  }

  /** True if a body is a loose piece of ground that has nothing at a point, because that was erased. */
  isGoneFrom(body, point) {
    const loose = this.#loose.find(({ mover }) => mover.body.handle === body.handle);
    return Boolean(loose) && !holdsPoint(loose.piece, toLocal(body, point));
  }

  /**
   * Erase what a brush of this width covers on its way along these points. Bodies fall through
   * the hole after the next physics step, or after settle().
   */
  erase(points, width) {
    const cuts = this.#looseUnder(points, width);
    const changes = this.#terrain.erase(points, width);
    if (!changes.length && !cuts.length) return;
    for (const { loose, erased } of cuts) this.#cut(loose, erased);
    for (const { part, gone, loose } of changes) {
      const built = this.#built.get(part);
      built.art.cut(part.pieces, gone);
      built.glue?.cut(part.pieces);
      this.#stale.push(...built.colliders);
      built.colliders = this.#collide(built.body, part.pieces.map(ringsOf));
      for (const piece of loose) this.#drop(piece, part.color);
    }
    this.#changed(boundsOf([...brushArea(points, width), ...changes.flatMap(({ gone }) => gone)]));
  }

  /** The loose pieces under a brush, with what it would erase of each. */
  #looseUnder(points, width) {
    return this.#loose.flatMap((loose) => {
      if (loose.mover.gone) return [];
      // As exact as a replay knows it, so that a replay cuts the same.
      const { x, y } = loose.mover.body.translation();
      const angle = Math.round(loose.mover.body.rotation() / ANGLE) * ANGLE;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const local = points.map((p) => {
        const [dx, dy] = [p.x - Math.round(x * 100) / 100, p.y - Math.round(y * 100) / 100];
        return { x: dx * cos + dy * sin, y: dy * cos - dx * sin };
      });
      const area = brushArea(local, width);
      if (!boxesMeet(boundsOf(loose.piece), boundsOf(area))) return [];
      const erased = intersect(loose.piece, area);
      return erased.length ? [{ loose, erased }] : [];
    });
  }

  /** Cut a loose piece. The biggest part that is left stays the same body, and others come off it. */
  #cut(loose, erased) {
    const { mover, color, falls } = loose;
    const { body } = mover;
    const pieces = piecesLeft(loose.piece, erased).filter((piece) => sizeOf(piece) > CRUMB).sort((a, b) => sizeOf(b) - sizeOf(a));
    this.#undress(mover);
    if (!pieces.length) {
      // It keeps its place in the list of movers, which replays go by.
      Object.assign(mover, { gone: true, outline: [] });
      loose.piece = [];
      body.setEnabled(false);
      return;
    }
    const [biggest, ...others] = pieces;
    const spin = body.angvel();
    for (const piece of others) {
      const other = this.#makeLoose(piece, color, { ...body.translation(), angle: body.rotation() }, falls);
      if (!falls) continue;
      const at = other.worldCom();
      other.setLinvel(body.velocityAtPoint(at), true);
      other.setAngvel(spin, true);
    }
    this.#shape(loose, biggest);
  }

  /** Take the shape and the artwork off a loose piece. */
  #undress({ body, art }) {
    const colliders = Array.from({ length: body.numColliders() }, (_, i) => body.collider(i));
    for (const collider of colliders) this.#physics.world.removeCollider(collider, true);
    disposeOf(art);
    art.removeFromParent();
  }

  #removeLoose({ body, art }) {
    this.#physics.physics.remove(body);
    art.removeFromParent();
    disposeOf(art);
  }

  /** Make a piece that came loose fall. */
  #drop(piece, color) {
    const box = boundsOf(piece);
    const home = { x: (box.left + box.right) / 2, y: (box.bottom + box.top) / 2 };
    const rings = ringsOf(piece).map((ring) => ring.map(({ x, y }) => ({ x: x - home.x, y: y - home.y })));
    // It still lies inside the old ground, so it only starts to fall once that is gone.
    this.#makeLoose(rings.flatMap(areaFrom), color, home, false);
  }

  #makeLoose(piece, color, { x, y, angle = 0 }, falls) {
    const { RAPIER, world } = this.#physics;
    const { fixed, dynamic } = RAPIER.RigidBodyDesc;
    const body = world.createRigidBody((falls ? dynamic() : fixed()).setTranslation(x, y).setRotation(angle).setCcdEnabled(true));
    const loose = { mover: { body }, color, falls };
    this.#shape(loose, piece);
    this.#loose.push(loose);
    this.#movers.push(loose.mover);
    return body;
  }

  /** Give a loose piece its shape, as an area around its body. */
  #shape(loose, piece) {
    const { mover, color } = loose;
    const rings = ringsOf(piece);
    this.#collide(mover.body, [rings], { density: LOOSE_DENSITY, friction: LOOSE_FRICTION });
    mover.body.recomputeMassPropertiesFromColliders();
    const art = looseArt(piece, color);
    art.position.z = 1;
    this.#root.add(art);
    this.#physics.physics.track(mover.body, art);
    loose.piece = piece;
    Object.assign(mover, { outline: seamed(rings), art });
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
    if (!changed.length) return; // without a hole there are no loose pieces
    for (const { mover } of this.#loose) this.#removeLoose(mover);
    if (this.#loose.length) this.#movers.splice(-this.#loose.length);
    this.#loose = [];
    for (const part of changed) {
      const built = this.#built.get(part);
      this.#stale.push(...built.colliders);
      built.colliders = this.#collide(built.body, [[part.points]]);
      built.art.reset();
      built.glue?.reset();
    }
    this.#clearStale();
    this.#changed(boundsOf(changed.flatMap(({ whole }) => whole)));
  }

  /** Remember what is left, and where the loose pieces are. Returns a function that puts it back. */
  save() {
    const { physics } = this.#physics;
    const parts = this.#terrain.parts.map(({ pieces }) => pieces);
    const pieces = this.#loose.map((loose) => ({
      loose, piece: loose.piece, falls: loose.falls, gone: Boolean(loose.mover.gone), putBack: physics.save(loose.mover.body),
    }));
    return () => this.#restore(parts, pieces);
  }

  #restore(parts, pieces) {
    const extra = this.#loose.splice(pieces.length); // new ones always come last
    if (extra.length) this.#movers.splice(-extra.length);
    for (const { mover } of extra) this.#removeLoose(mover);
    let hasChanged = extra.length > 0;
    for (const { loose, piece, falls, gone, putBack } of pieces) {
      const { mover } = loose;
      if (loose.piece !== piece) {
        hasChanged = true;
        this.#undress(mover);
        Object.assign(mover, { gone });
        mover.body.setEnabled(!gone);
        this.#shape(loose, piece);
      }
      loose.falls = falls;
      putBack();
    }
    this.#terrain.parts.forEach((part, i) => {
      if (part.pieces === parts[i]) return;
      part.pieces = parts[i];
      const built = this.#built.get(part);
      this.#stale.push(...built.colliders);
      built.colliders = this.#collide(built.body, part.pieces.map(ringsOf));
      built.art.reset();
      built.glue?.reset();
      const gone = subtract(part.whole, part.pieces.flat());
      if (gone.length) {
        built.art.cut(part.pieces, gone);
        built.glue?.cut(part.pieces);
      }
      hasChanged = true;
    });
    if (hasChanged) this.#changed(boundsOf(this.#terrain.parts.flatMap(({ whole }) => whole)));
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
