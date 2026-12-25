import { Group, Mesh } from 'three';
import { fillGeometry, lineGeometry, lineMaterial } from '../../art/lines.js';
import { INK, WOOD } from '../../art/palette.js';
import { emit } from '../events.js';
import { eggSign } from './eggArt.js';
import { BODY } from '../../player/tuning.js';

const WIDE = 1.7;
export const HOLE = { w: WIDE, deep: 1.7 };
const SWALLOWS = 0.55; // metres under the rim that the middle of something has to be
const LEAST = { player: 9.6, thing: 6.5 }; // metres per second that they come out with at least, to get clear of the rim
const FEET_FIRST = { in: 0.3, out: 0.45 }; // where the middle of the player is over the rim when they go in, before a wall slows them, and out
const ASIDE = { player: 3, thing: 2.4 }; // and to the side, for holes that have a `way`
const EARTH = 0x5b4636;

/**
 * Two rabbit holes that lead to each other: { a: { x, y, way, down }, b: { ... }, color }, where (x, y) is the middle of the
 * rim. Whatever falls into one comes out of the other as fast as it went in: the player, eggs, boulders and
 * drawings. `way` is the side it hops to, -1 or 1. A hole with `down: true` is in a ceiling, so things only fall out of it.
 * The ground needs a pit for each, HOLE.w wide and HOLE.deep deep.
 */
export class Burrow {
  constructor({ a, b, color }) {
    this.holes = [a, b];
    this.arts = this.holes.map((hole) => holeArt(hole, color));
  }

  /** The hole that something with its middle at a point has fallen into, and the one it comes out of. */
  #at({ x, y }, isPlayer) {
    const i = this.holes.findIndex((hole) => !hole.down && Math.abs(x - hole.x) < WIDE / 2 && y < hole.y + (isPlayer ? FEET_FIRST.in : -SWALLOWS) && y > hole.y - HOLE.deep - 0.3);
    return i < 0 ? null : { from: this.holes[i], to: this.holes[1 - i] };
  }

  /** Send a body on its way. Returns how far it was moved, or null. */
  pass(body, isPlayer = false) {
    const at = body.translation();
    const trip = this.#at(at, isPlayer);
    if (!trip) return null;
    const { from, to } = trip;
    const v = body.linvel();
    const kind = isPlayer ? 'player' : 'thing';
    const speed = to.down ? -Math.max(2, Math.hypot(v.x, v.y) * 0.5) : Math.max(LEAST[kind], Math.hypot(v.x, v.y));
    const shift = { x: to.x - at.x, y: to.y + (to.down ? -BODY.halfHeight * 0.5 : isPlayer ? FEET_FIRST.out : 0.1) - at.y };
    body.setLinvel({ x: (to.way ?? 0) * ASIDE[kind], y: speed }, true);
    emit('burrow', { x: from.x, y: from.y });
    emit('burrow', { x: to.x, y: to.y });
    return shift;
  }
}

function holeArt({ x, y, down = false }, color) {
  const art = new Group();
  const add = (geometry, tint, z) => {
    const mesh = new Mesh(geometry, lineMaterial(tint));
    mesh.position.z = z;
    art.add(mesh);
  };
  const s = down ? 1 : -1;
  const a = WIDE / 2;
  const deep = HOLE.deep * s;
  const dark = [[-a, 0], [-a, deep], [a, deep], [a, 0]].map(([px, py]) => ({ x: px, y: py }));
  add(fillGeometry(down ? dark.reverse() : dark), EARTH, -2);
  add(fillGeometry([[-a * 0.7, deep * 0.3], [-a * 0.7, deep], [a * 0.7, deep], [a * 0.7, deep * 0.3]].map(([px, py]) => ({ x: px, y: py }))), 0x2a2028, -1.9);
  // Clods of earth around the rim, and a sign with the color of the pair.
  for (const k of [-1, 1]) {
    for (const [dx, dy, r] of [[0.14, 0.1, 0.34], [0.42, 0.04, 0.24], [-0.02, -0.12, 0.22]]) {
      add(lineGeometry([{ x: k * (a + dx), y: -s * dy }], r + 0.1), INK, 0.3);
      add(lineGeometry([{ x: k * (a + dx), y: -s * dy }], r), WOOD, 0.31);
    }
  }
  if (!down) {
    add(lineGeometry([{ x: a + 0.75, y: 0 }, { x: a + 0.75, y: 0.95 }], 0.12), INK, -0.6);
    const sign = eggSign(0.27, color);
    sign.position.set(a + 0.75, 1.15, -0.5);
    art.add(sign);
  } else {
    const sign = eggSign(0.24, color);
    sign.position.set(a + 0.6, 0.45, 0.4);
    art.add(sign);
  }
  art.position.set(x, y, 0);
  return art;
}
