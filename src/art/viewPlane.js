import * as THREE from 'three';
import { DRAIN_GLSL, NOISE_GLSL, page } from './page.js';

/**
 * A sheet that always covers the whole view, at a depth of z, for mist, light or darkness. `body` is the end of a
 * fragment shader that sets `vec4 color`, with straight alpha. It knows `world`, the place on the page in metres,
 * `corner`, the page's upper left corner, `time` in real seconds, noise(vec2) and cloudy(vec2), and whatever is in
 * `uniforms`, which are declared by `head`. The drawing order goes by z, as for everything else: the page's things
 * are between -8 and 4.
 */
export function viewPlane({ z, body, head = '', uniforms = {}, blending = THREE.NormalBlending }) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending,
      uniforms: { time: page.time, drain: page.drain, corner: page.corner, ...uniforms },
      vertexShader: /* glsl */ `
        varying vec2 world;
        void main() {
          vec4 p = inverse(viewMatrix) * inverse(projectionMatrix) * vec4(position.xy, 0.0, 1.0);
          world = p.xy;
          vec4 deep = projectionMatrix * viewMatrix * vec4(p.xy, ${z.toFixed(2)}, 1.0);
          gl_Position = vec4(position.xy, deep.z / deep.w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 world;
        uniform vec2 corner;
        uniform float time;
        ${NOISE_GLSL}
        ${DRAIN_GLSL}
        ${head}
        void main() {
          vec4 color = vec4(0.0);
          ${body}
          gl_FragColor = vec4(drained(color.rgb), color.a);
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.position.z = z; // only for the drawing order
  mesh.frustumCulled = false;
  return mesh;
}
