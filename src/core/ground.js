import * as THREE from 'three';
import { toLocal } from '../ink/axle.js';
import { signedArea } from '../ink/geometry.js';
import { ANGLE } from '../replay/format.js';
import {
  areaFrom, boundsOf, boxesMeet, brushArea, holdsPoint, intersect, piecesLeft, ringsOf, seamed, sizeOf,
} from './clip.js';
import { emit } from './events.js';
import { GroundArt, looseArt, permanentArt } from './groundArt.js';
import { ICY } from './slippery.js';
import { openSky } from './snowCover.js';
import { SuperglueArt } from './superglueArt.js';
import { CRUMB, Terrain } from './terrain.js';

const FRICTION = 0.9;
const LOOSE_FRICTION = 0.7;
const LOOSE_DENSITY = 45; // kg per square metre, which sinks in water
const ICE_DENSITY = 22; // and ice floats, high enough to carry the player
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
  #loose = []; // { mover, piece, color, ice, falls }, where the piece is an area around its body
  #stale = []; // colliders to take away after the next step
  #bottom;

  /**
   * @param movers the level's list of what can move, which loose pieces are added to
   * @param tuft draws what grows on it in the place of grass (see art/themes)
   */
  constructor(data, { RAPIER, world, physics, root, movers, tuft = null }) {
    this.#physics = { RAPIER, world, physics };
    this.#root = root;
    this.#movers = movers;
    this.#bottom = data.bounds.bottom - LOST;
    this.#terrain = new Terrain(data);
    const isOpen = data.holiday?.indoors ? () => false : data.holiday ? openSky(data.solids) : null;
    this.#built = new Map(this.#terrain.parts.map((part) => {
      const art = new GroundArt(part.rings ?? [part.points], part.color, data.thorns, { isOpen, ice: part.ice, tuft });
      root.add(art.group);
      const glue = part.superglue ? new SuperglueArt(part.points) : null;
      if (glue) root.add(glue.group);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      return [part, { art, glue, body, colliders: this.#collide(body, [[part.points]], part) }];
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
      built.colliders = this.#collide(built.body, part.pieces.map(ringsOf), part);
      for (const piece of loose) this.#drop(piece, part);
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
    const { world } = this.#physics;
    const { mover, falls } = loose;
    const { body } = mover;
    const pieces = piecesLeft(loose.piece, erased).filter((piece) => sizeOf(piece) > CRUMB).sort((a, b) => sizeOf(b) - sizeOf(a));
    const colliders = Array.from({ length: body.numColliders() }, (_, i) => body.collider(i));
    for (const collider of colliders) world.removeCollider(collider, true);
    disposeOf(mover.art);
    mover.art.removeFromParent();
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
      const other = this.#makeLoose(piece, loose, { ...body.translation(), angle: body.rotation() }, falls);
      if (!falls) continue;
      const at = other.worldCom();
      other.setLinvel(body.velocityAtPoint(at), true);
      other.setAngvel(spin, true);
    }
    this.#shape(loose, biggest);
  }

  /** Make a piece that came loose fall. */
  #drop(piece, part) {
    const box = boundsOf(piece);
    const home = { x: (box.left + box.right) / 2, y: (box.bottom + box.top) / 2 };
    const rings = ringsOf(piece).map((ring) => ring.map(({ x, y }) => ({ x: x - home.x, y: y - home.y })));
    // It still lies inside the old ground, so it only starts to fall once that is gone.
    this.#makeLoose(rings.flatMap(areaFrom), part, home, false);
  }

  #makeLoose(piece, { color, ice }, { x, y, angle = 0 }, falls) {
    const { RAPIER, world } = this.#physics;
    const { fixed, dynamic } = RAPIER.RigidBodyDesc;
    const body = world.createRigidBody((falls ? dynamic() : fixed()).setTranslation(x, y).setRotation(angle).setCcdEnabled(true));
    const loose = { mover: { body, material: 'stone' }, color, ice, falls };
    this.#shape(loose, piece);
    this.#loose.push(loose);
    this.#movers.push(loose.mover);
    return body;
  }

  /** Give a loose piece its shape, as an area around its body. */
  #shape(loose, piece) {
    const { mover, color, ice } = loose;
    const rings = ringsOf(piece);
    this.#collide(mover.body, [rings], { density: ice ? ICE_DENSITY : LOOSE_DENSITY, friction: LOOSE_FRICTION, ice });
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

  /** The area of each solid as it was printed, before anything was erased or folded. */
  get printed() {
    return this.#terrain.parts.map(({ whole }) => whole);
  }

  /**
   * Fold the page, or open it again with null. Only the shape of the ground changes, at once; its
   * artwork stays as it was printed.
   * @param fold gives what is left of an area, in pieces
   */
  refold(fold) {
    for (const part of this.#terrain.parts) {
      const built = this.#built.get(part);
      this.#stale.push(...built.colliders);
      part.pieces = fold ? fold(part.whole) : [part.whole];
      built.colliders = this.#collide(built.body, part.pieces.map(ringsOf), part);
    }
    this.#clearStale();
    this.#changed(boundsOf(this.#terrain.parts.flatMap(({ whole }) => whole)));
  }

  /** Put back everything that was erased. */
  reset() {
    const changed = this.#terrain.reset();
    if (!changed.length) return; // without a hole there are no loose pieces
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
      built.colliders = this.#collide(built.body, [[part.points]], part);
      built.art.reset();
      built.glue?.reset();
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
  #collide(body, pieces, { density = 1, friction = FRICTION, ice = false } = {}) {
    const { RAPIER, world } = this.#physics;
    const { Min, Average } = RAPIER.CoefficientCombineRule;
    return pieces.flatMap((rings) => {
      const [outline, ...holes] = rings.map((ring) => ring.map((p) => new THREE.Vector2(p.x, p.y)));
      const corners = rings.flat();
      return THREE.ShapeUtils.triangulateShape(outline, holes).flatMap((triangle) => {
        const [a, b, c] = triangle.map((i) => corners[i]);
        // Corners in a straight line can give a triangle with no area.
        if (Math.abs(signedArea([a, b, c])) < 1e-4) return [];
        return world.createCollider(RAPIER.ColliderDesc.triangle(a, b, c).setFriction(ice ? ICY : friction).setFrictionCombineRule(ice ? Min : Average).setDensity(density), body);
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
