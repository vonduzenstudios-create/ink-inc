import * as THREE from 'three';

/**
 * A flat geometry made of round, slightly ragged blobs: [{x, y, r}].
 * It carries the same attributes as lineGeometry, so lineMaterial can make it wet.
 * An along of -1 marks a blob, whose offset runs from 0 in the middle to 1 at the edge.
 */
export function blobGeometry(blobs, ragged = 0.12) {
  const position = [];
  const offset = [];
  const index = [];
  for (const { x, y, r } of blobs) {
    const sides = r > 0.08 ? 40 : 18;
    const shine = r > 0.08 ? 1 : 0; // tiny drops are too small for a highlight
    const turn = Math.random() * 6;
    const o = position.length / 3;
    position.push(x, y, 0);
    offset.push(0, 0);
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * Math.PI * 2;
      const far = r * (1 + (shine ? ragged : ragged * 0.4) * (0.6 * Math.sin(t * 3 + turn) + 0.4 * Math.sin(t * 5 - turn * 2)));
      position.push(x + Math.cos(t) * far, y + Math.sin(t) * far, 0);
      offset.push(Math.cos(t) * shine, Math.sin(t) * shine);
      index.push(o, o + 1 + i, o + 1 + ((i + 1) % sides));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('offset', new THREE.Float32BufferAttribute(offset, 2));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(new Float32Array(position.length / 3).fill(-1), 1));
  geometry.setIndex(index);
  return geometry;
}
