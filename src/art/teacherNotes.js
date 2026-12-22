import * as THREE from 'three';
import { lineGeometry, lineMaterial, subdivide } from './lines.js';
import { APPLE } from './palette.js';

const WIDTH = 0.08;
const DASH = 0.42;
const GAP = 0.3;
const HEAD = 0.6; // length of the arrow's head
const BEHIND = -4; // in front of the clouds, and behind everything that is solid

/**
 * What the teacher drew on the page in red pencil, to show an idea: a dashed arrow. It is only a
 * picture, and stays red while the page drains to gray, because that is when the player draws.
 */
export function teacherNote({ from, to }) {
  const group = new THREE.Group();
  group.position.z = BEHIND;
  const material = lineMaterial(APPLE, { vivid: true });
  const add = (points) => group.add(new THREE.Mesh(lineGeometry(subdivide(points, 0.2, false), WIDTH), material));

  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const at = (d) => ({ x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d });
  for (let d = 0; d < length - HEAD / 2; d += DASH + GAP) add([at(d), at(Math.min(d + DASH, length))]);
  const side = (turn) => ({ x: to.x - Math.cos(angle + turn) * HEAD, y: to.y - Math.sin(angle + turn) * HEAD });
  add([side(0.5), to, side(-0.5)]);
  return group;
}
