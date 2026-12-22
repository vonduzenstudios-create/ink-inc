import * as THREE from 'three';
import { DRAIN_GLSL, NOISE_GLSL, page } from './page.js';

/**
 * The desk under the page, which shows around it once the page is tipped. The desk itself never
 * turns, and that gives the eye something to hold on to.
 */
export function createDesk() {
  const uniforms = {
    /** Half of the view's width and height, in metres. */
    extent: { value: new THREE.Vector2(1, 1) },
    angle: { value: 0 },
    zoom: { value: 1 },
    drain: page.drain,
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 at;
        void main() {
          at = position.xy;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 at;
        uniform vec2 extent;
        uniform float angle;
        uniform float zoom;
        ${NOISE_GLSL}
        ${DRAIN_GLSL}
        // How far a place on the desk is outside the sheet, which has round corners.
        float outside(vec2 p) {
          p = vec2(p.x * cos(angle) - p.y * sin(angle), p.x * sin(angle) + p.y * cos(angle));
          vec2 d = abs(p) - extent + 0.35;
          return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.35;
        }
        void main() {
          vec2 p = at * extent / zoom;
          float far = outside(p);
          float aa = fwidth(p.x) * 1.5;
          float lifted = min(1.0, abs(angle) * 4.0);
          float grain = noise(vec2(p.x * 0.7, p.y * 9.0)) * 0.6 + noise(vec2(p.x * 2.1, p.y * 31.0)) * 0.4;
          vec3 c = mix(vec3(0.17, 0.11, 0.075), vec3(0.27, 0.185, 0.125), grain);
          float board = abs(fract(p.y / 3.4 + 0.3) - 0.5) * 3.4;
          c *= 1.0 - 0.45 * (1.0 - smoothstep(0.02, 0.06, board));
          // The sheet is held a little above the desk.
          float under = outside(p + vec2(0.25, 0.7) * lifted);
          c *= 1.0 - 0.55 * (1.0 - smoothstep(-0.3, 0.9, under));
          float edge = 1.0 - smoothstep(0.05 - aa, 0.05, abs(far));
          c = mix(c, vec3(0.007, 0.007, 0.008), edge);
          float shade = max(edge, smoothstep(-aa, 0.0, far));
          gl_FragColor = vec4(drained(c), shade);
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  mesh.visible = false;
  return { mesh, uniforms };
}
