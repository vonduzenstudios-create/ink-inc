import * as THREE from 'three';
import { DRAIN_GLSL, NOISE_GLSL, page } from '../art/page.js';

const REACH = 1.05; // half the width of the picture of a splat, for blots about one unit across
const DEEP = 0.12; // distances to the edge are kept from this far outside to this far inside
const MELT = 0.028; // how far blots that nearly touch run into each other

const quad = new THREE.PlaneGeometry(REACH * 2, REACH * 2);
const between = (min, max) => min + Math.random() * (max - min);

/** Push blots about as if they had hit the page at a slant, so no two splats are the same. */
export function thrown(blobs, { slant = 0.12, bend = 0.04 } = {}) {
  const along = Math.random() * Math.PI;
  const [cos, sin] = [Math.cos(along), Math.sin(along)];
  const long = 1 + between(0.3, 1) * slant;
  const [a, b, c, d] = Array.from({ length: 4 }, () => Math.random() * 6);
  return blobs.map(({ x, y, r }) => {
    const u = (x * cos + y * sin) * long;
    const v = (y * cos - x * sin) / long;
    return {
      x: u * cos - v * sin + bend * (Math.sin(y * 5 + a) + 0.5 * Math.sin(y * 11 + b)),
      y: u * sin + v * cos + bend * (Math.sin(x * 5 + c) + 0.5 * Math.sin(x * 11 + d)),
      r: r * (1 + bend * 3 * Math.sin(x * 7 + y * 6 + a)),
    };
  });
}

/** How far each spot is inside the edge of the blots, from 0 (DEEP outside) to 255 (DEEP inside). */
export function inkDepths(blobs, n) {
  const depths = new Float32Array(n * n).fill(-DEEP);
  const cell = (REACH * 2) / n;
  const column = (at) => (at + REACH) / cell - 0.5;
  for (const { x, y, r } of blobs) {
    const far = r + DEEP;
    const [left, right] = [Math.max(0, Math.ceil(column(x - far))), Math.min(n - 1, Math.floor(column(x + far)))];
    const [bottom, top] = [Math.max(0, Math.ceil(column(y - far))), Math.min(n - 1, Math.floor(column(y + far)))];
    for (let row = bottom; row <= top; row++) {
      for (let col = left; col <= right; col++) {
        const i = row * n + col;
        const here = r - Math.hypot((col + 0.5) * cell - REACH - x, (row + 0.5) * cell - REACH - y);
        const near = Math.max(0, MELT - Math.abs(here - depths[i])) / MELT;
        depths[i] = Math.max(here, depths[i]) + near * near * MELT * 0.25;
      }
    }
  }
  return Uint8Array.from(depths, (depth) => Math.max(0, Math.min(1, depth / (2 * DEEP) + 0.5)) * 255);
}

/**
 * Ink that soaked into the page: wet and dark, then dried unevenly with a darker rim, then gone.
 * Uniforms: `wet` goes from 1 to 0 as it dries, and `faded` from 0 to 1 as it leaves the page.
 */
export function splatMesh(blobs, color, size) {
  const n = size < 0.5 ? 48 : 128;
  const depths = new THREE.DataTexture(inkDepths(blobs, n), n, n, THREE.RedFormat);
  depths.minFilter = depths.magFilter = THREE.LinearFilter;
  depths.unpackAlignment = 1;
  depths.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      color: { value: new THREE.Color(color) },
      depths: { value: depths },
      drain: page.drain,
      size: { value: size },
      seed: { value: Math.random() * 90 },
      wet: { value: 1 },
      faded: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 local;
      void main() {
        local = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 local;
      uniform vec3 color;
      uniform sampler2D depths;
      uniform float size;
      uniform float seed;
      uniform float wet;
      uniform float faded;
      ${NOISE_GLSL}
      ${DRAIN_GLSL}
      void main() {
        // The grain is that of the paper, so it is as fine on a small drop as on a big splat.
        vec2 p = local * size + seed;
        vec2 creep = vec2(cloudy(p * 5.0), cloudy(p * 5.0 + 31.0)) - 0.5;
        float depth = (texture2D(depths, (local + creep * 0.09) / ${(REACH * 2).toFixed(2)} + 0.5).r - 0.5) * ${(DEEP * 2).toFixed(2)};
        depth += (noise(p * 38.0) - 0.5) * 0.022;
        float soft = max(fwidth(depth), 0.004);
        float inside = smoothstep(-soft, soft, depth);
        if (inside <= 0.0) discard;

        float pooled = cloudy(p * 3.1 + 5.0);
        float grain = noise(p * 30.0) * 0.6 + noise(p * 61.0) * 0.4;
        float rim = 1.0 - smoothstep(0.0, 0.035, depth);
        float dry = 0.36 + 0.5 * smoothstep(0.25, 0.75, pooled) + 0.2 * rim - 0.22 * smoothstep(0.5, 0.8, grain);
        float strength = mix(clamp(dry, 0.0, 0.9), 0.96, wet);

        // Where the ink is thin it goes first, so it leaves in patches.
        float thick = 0.65 * pooled + 0.2 * grain + 0.15 * rim;
        strength *= smoothstep(faded * 1.1 - 0.3, faded * 1.1, thick) * (1.0 - faded * faded);
        // Out of the way of somebody who is drawing.
        strength *= 1.0 - 0.65 * drain;
        gl_FragColor = vec4(drained(color), strength * inside);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose', () => depths.dispose());
  return new THREE.Mesh(quad, material);
}
