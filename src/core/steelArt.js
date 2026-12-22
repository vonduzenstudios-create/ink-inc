import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { INK } from '../art/palette.js';

const EVERY = 0.2; // metres between the marks of a ruler
const LONGEST = [0.42, 0.18, 0.18, 0.18, 0.18, 0.3, 0.18, 0.18, 0.18, 0.18]; // each tenth mark is long, and each fifth longer than the rest
const EDGE = 1.5; // metres; shorter edges have no marks

/** Marks along the lower edges of a steel solid, which make it a metal ruler. Each is a child of its own, at its place on the edge. */
export function rulerMarks(points) {
  const group = new THREE.Group();
  const material = lineMaterial(INK);
  points.forEach((a, i) => {
    // Outlines run counter-clockwise, so lower edges run left to right, and those on the left side go down.
    const b = points[(i + 1) % points.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    if (length < EDGE || ux < -0.1 || uy > 0.7) return;
    for (let k = 1; k * EVERY < length - 0.3; k++) {
      const deep = 0.1 + LONGEST[k % 10];
      const mark = new THREE.Mesh(lineGeometry([{ x: 0, y: 0 }, { x: -uy * deep, y: ux * deep }], 0.045), material);
      // A little inside of the edge, so that it is erased along with it.
      mark.position.set(a.x + ux * k * EVERY - uy * 0.06, a.y + uy * k * EVERY + ux * 0.06, 0.009);
      group.add(mark);
    }
  });
  return group;
}

/** Rivets in the corners of a steel box, and the light on its side. */
export function rivets(size) {
  const group = new THREE.Group();
  const dark = lineMaterial(INK);
  const light = lineMaterial(0xffffff);
  const far = size / 2 - 0.27;
  for (const [x, y] of [[-far, -far], [far, -far], [far, far], [-far, far]]) group.add(new THREE.Mesh(lineGeometry([{ x, y }], 0.11), dark));
  for (const [from, to, width] of [[-0.3, 0.12, 0.09], [-0.12, 0.3, 0.05]]) {
    group.add(new THREE.Mesh(lineGeometry([{ x: from * far * 2, y: to * far * 2 }, { x: to * far * 2, y: -from * far * 2 }].map(({ x, y }) => ({ x: x * 0.7, y: y * 0.7 })), width), light));
  }
  group.position.z = 0.012;
  return group;
}
