import * as THREE from 'three';
import { lineGeometry, lineMaterial } from '../art/lines.js';
import { INK } from '../art/palette.js';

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
