import * as THREE from 'three';
import { APPLE, CLOUD, DOOR, GRASS, STONE, WOOD } from '../art/palette.js';
import { blob, box, card, vivid } from './cards.js';

/** Block letters, 4 high, as [width, points]. */
const LETTERS = {
  I: [1.15, box(0, 0, 1.15, 4)],
  N: [3.2, [[0, 0], [1.05, 0], [1.05, 2.1], [2.15, 0], [3.2, 0], [3.2, 4], [2.15, 4], [2.15, 1.9], [1.05, 4], [0, 4]]],
  K: [3.3, [[0, 0], [1.05, 0], [1.05, 1.25], [1.4, 1.65], [2.1, 0], [3.35, 0], [2.15, 2.4], [3.3, 4], [2.05, 4], [1.05, 2.6], [1.05, 4], [0, 4]]],
  C: [3.1, blob([1.1, ...Array.from({ length: 25 }, (_, i) => {
    const a = 0.85 + (i / 24) * (Math.PI * 2 - 1.7);
    return [1.78 + Math.cos(a) * 1.25, 2 + Math.sin(a) * 1.45];
  })])],
};
const COLORS = [APPLE, CLOUD, GRASS, DOOR, STONE, WOOD];

/** A word in fat letters, soaked with colour. userData.letters are the letters: { mesh, x, width }. */
export function title(text) {
  const root = new THREE.Group();
  const letters = [];
  let x = 0;
  for (const char of text) {
    if (char === ' ') {
      x += 1.3;
      continue;
    }
    const [width, points] = LETTERS[char];
    const mesh = vivid(card(points, COLORS[letters.length % COLORS.length], { line: 0.2, gap: 0.24, inner: 0.07 }));
    mesh.position.x = x;
    root.add(mesh);
    letters.push({ mesh, x, width });
    x += width + 0.42;
  }
  root.userData = { letters, width: x - 0.42 };
  return root;
}
