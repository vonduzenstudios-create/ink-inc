import * as THREE from 'three';

export const clamp = (t) => Math.min(1, Math.max(0, t));
export const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
/** How far a moment is between two others, eased, from 0 to 1. */
export const between = (t, from, to) => ease((t - from) / (to - from));
const lerp = (a, b, k) => a + (b - a) * k;

/** Point a camera: { eye: [x, y, z], at: [x, y, z], fov }. roll tips the head, in radians. */
export function aim(camera, { eye, at, fov = 50, roll = 0 }) {
  camera.position.set(...eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(new THREE.Vector3(...at));
  if (roll) camera.rotateZ(roll);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

/** A shot some way between two others. */
export function mixShots(a, b, k) {
  const each = (from, to) => from.map((v, i) => lerp(v, to[i], k));
  return { eye: each(a.eye, b.eye), at: each(a.at, b.at), fov: lerp(a.fov ?? 50, b.fov ?? 50, k), roll: lerp(a.roll ?? 0, b.roll ?? 0, k) };
}

/**
 * Camera work from a list of [seconds, shot, how]. The camera moves there from the shot before and
 * arrives at that time, or jumps there with how 'cut'. A shot that is listed twice is held.
 * With calm it never moves and only cuts, for those who asked their system for less motion.
 */
export function cameraWork(list, { calm = false } = {}) {
  return (t) => {
    const next = list.findIndex(([when]) => when > t);
    if (next < 0) return list.at(-1)[1];
    if (next === 0) return list[0][1];
    const [from, a] = list[next - 1];
    const [to, b, how] = list[next];
    if (how === 'cut') return a;
    const k = (t - from) / (to - from);
    if (calm) return k < 0.5 ? a : b;
    return mixShots(a, b, ease(k));
  };
}
