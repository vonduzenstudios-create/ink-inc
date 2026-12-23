import * as THREE from 'three';
import { penArt } from '../visuals/sketch.js';
import { blob, card, curve, line } from './cards.js';
import { SKIN, SKIN_LINE } from './people.js';

/*
 * Hands as whoever they belong to sees them, lying flat on the desk. Their arms come from below the
 * picture, or from above it for someone on the other side of the desk (turn them around for that).
 */

const flesh = (points, z = 0) => card(points, SKIN_LINE, { fill: SKIN, inner: 0.05, z });

/** An open hand with its fingers up. The middle of its palm is at the origin. mirrored makes it a right hand. */
export function openHand({ sleeve, mirrored = false }) {
  const m = mirrored ? -1 : 1;
  const flip = (points) => points.map(([x, y]) => [x * m, y]);
  const root = new THREE.Group();
  root.add(
    card(flip(blob([3, [0.2, -4.2], [1.3, -9], [3, -18]])), sleeve, { z: 0.05 }),
    flesh(flip(blob(
      [2.7, [0.05, 0], [0.1, -0.7]], [2, [0.1, -1], [0.3, -3.4]],
      [0.9, [1, 0.6], [1.75, 2.9]], [0.92, [0.35, 0.9], [0.55, 3.6]], [0.9, [-0.35, 0.9], [-0.7, 3.4]], [0.78, [-0.95, 0.5], [-1.85, 2.5]],
      [1, ...curve([[0.9, -1.2], [2, -0.4], [2.9, 0.75]])],
    ))),
    line(flip(curve([[-0.7, 0.55], [-0.4, 0.4], [-0.1, 0.6]])), { width: 0.08, z: 0.04 }),
    line(flip(curve([[0.1, 0.6], [0.4, 0.35], [0.75, 0.55]])), { width: 0.08, z: 0.04 }),
  );
  return root;
}

/**
 * A right hand that holds something. What it holds has its tip at the origin and leans toward the
 * lower right. `held` is the group for that, in which up is away from the tip.
 */
export function holdingHand({ sleeve, object = penArt() }) {
  const root = new THREE.Group();
  const held = new THREE.Group();
  held.rotation.z = -Math.PI * 0.72;
  held.scale.setScalar(1.75);
  held.position.z = 0.35;
  held.add(object);
  root.add(
    card(blob([3.2, [7, -7.2], [9.5, -11], [13, -20]]), sleeve, { z: 0.05 }),
    // The curled fingers under the pen, and the pointing one and the thumb over it.
    flesh(blob([3, [4.7, -4.4], [5.6, -5.4]], [2.2, [5.8, -5.6], [7, -7.2]], [1.25, [3.4, -4.6], [4.2, -5.4]], [1.2, [3.7, -5.6], [4.6, -6]])),
    held,
    flesh(blob([1.02, ...curve([[4.9, -3.2], [3.7, -2], [2.45, -1.75]])], [1.8, [4.9, -3.4], [5.3, -4]]), 0.75),
    flesh(blob([1.05, ...curve([[4.4, -5], [3.3, -4.1], [2.7, -3]])]), 0.8),
  );
  return { root, held };
}

/** An arm from the other side of the desk, whose fingertips are at the origin. What it brings goes in `carry`. */
export function givingHand({ sleeve }) {
  const root = new THREE.Group();
  const carry = new THREE.Group();
  carry.position.z = 0.4;
  root.add(
    card(blob([3.4, [0.3, 6.6], [1.2, 12], [3, 30]]), sleeve, { z: 0.05 }),
    flesh(blob([2.7, [0.1, 2.7], [0.2, 3.6]], [2.1, [0.2, 4], [0.3, 6]], [1, ...curve([[-0.8, 2.4], [-1.1, 1.2], [-0.65, 0.1]])], [1, [0.1, 2.2], [0.1, 0.5]], [0.95, ...curve([[1, 2.4], [1.2, 1.3], [0.85, 0.5]])])),
    carry,
    flesh(blob([1.05, ...curve([[1.2, 3.6], [2, 2], [1.35, 0.35]])]), 0.8),
  );
  return { root, carry };
}
