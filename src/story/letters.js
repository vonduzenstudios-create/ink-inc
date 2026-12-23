import * as THREE from 'three';
import { APPLE, CLOUD, DOOR, GRASS, STONE, WOOD } from '../art/palette.js';
import { blob, card, curve, ellipse, line, patch, vivid } from './cards.js';

/** Points on an arc, from one angle to another. */
const arc = (x, y, rx, ry, from, to, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
  const a = from + ((to - from) * i) / n;
  return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
});
const { PI } = Math;

/** Block letters, 4 high, as [width, points, the hole in it]. */
const LETTERS = {
  S: [2.95, blob([0.98, ...curve([[2.4, 2.9], [1.55, 3.5], [0.55, 2.85], [1.45, 2.05], [2.42, 1.2], [1.45, 0.5], [0.5, 1.1]])])],
  H: [3.2, [[0, 0], [1.05, 0], [1.05, 1.5], [2.15, 1.5], [2.15, 0], [3.2, 0], [3.2, 4], [2.15, 4], [2.15, 2.5], [1.05, 2.5], [1.05, 4], [0, 4]]],
  O: [3.5, ellipse(1.75, 2, 1.75, 2), ellipse(1.75, 2, 0.68, 0.92)],
  W: [4.6, [[0.75, 0], [1.75, 0], [2.3, 1.9], [2.85, 0], [3.85, 0], [4.6, 4], [3.55, 4], [3.2, 1.9], [2.7, 3.4], [1.9, 3.4], [1.4, 1.9], [1.05, 4], [0, 4]]],
  Y: [3.4, [[1.18, 0], [2.22, 0], [2.22, 1.6], [3.4, 4], [2.25, 4], [1.7, 2.65], [1.15, 4], [0, 4], [1.18, 1.6]]],
  U: [3.2, [[0, 4], ...arc(1.6, 1.6, 1.6, 1.6, PI, 2 * PI), [3.2, 4], [2.15, 4], ...arc(1.6, 1.6, 0.55, 0.6, 2 * PI, PI), [1.05, 4]]],
  R: [3.25, [[0, 0], [1.05, 0], [1.05, 1.3], [1.35, 1.3], [2.05, 0], [3.25, 0], [2.4, 1.55], ...arc(1.75, 2.7, 1.35, 1.3, -0.9, PI / 2), [0, 4]], [[1.05, 2.2], ...arc(1.6, 2.65, 0.45, 0.45, -PI / 2, PI / 2, 10), [1.05, 3.1]]],
  K: [3.3, [[0, 0], [1.05, 0], [1.05, 1.25], [1.4, 1.65], [2.1, 0], [3.35, 0], [2.15, 2.4], [3.3, 4], [2.05, 4], [1.05, 2.6], [1.05, 4], [0, 4]]],
};
const COLORS = [APPLE, CLOUD, GRASS, DOOR, STONE, WOOD];

/** Words in fat letters, soaked with colour. Holes show `under`, the colour of what they lie on. userData.letters are the letters: { mesh, x, width }. */
export function title(text, under) {
  const root = new THREE.Group();
  const letters = [];
  let x = 0;
  for (const char of text) {
    if (char === ' ') {
      x += 1.3;
      continue;
    }
    const [width, points, hole] = LETTERS[char];
    const mesh = card(points, COLORS[letters.length % COLORS.length], { line: 0.2, gap: 0.24, inner: 0.07 });
    if (hole) mesh.add(patch(hole, under, { z: 0.03 }), line(hole, { width: 0.2, closed: true, z: 0.04 }));
    vivid(mesh);
    mesh.position.x = x;
    root.add(mesh);
    letters.push({ mesh, x, width });
    x += width + 0.42;
  }
  root.userData = { letters, width: x - 0.42 };
  return root;
}
