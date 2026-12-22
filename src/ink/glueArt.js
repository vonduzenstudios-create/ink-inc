import * as THREE from 'three';
import { lineGeometry } from '../art/lines.js';
import { NOISE_GLSL, page } from '../art/page.js';

const RIM = 0.035; // metres

/**
 * A patch of glitter glue: clear and pearly, with glitter that twinkles.
 * As it is about to tear, it turns red, shivers and goes stringy.
 */
export class GlueArt {
  group = new THREE.Group();
  #r;
  #meshes;
  #wear = 0;

  /** @param r half the width of the brush, in metres */
  constructor(r) {
    this.#r = r;
    this.uniforms = { time: page.time, wear: { value: 0 }, seed: { value: Math.random() * 40 } };
    // The rim shows around the glue, which lies on top of it.
    this.#meshes = [true, false].map((rim) => new THREE.Mesh(new THREE.BufferGeometry(), material(this.uniforms, rim)));
    this.#meshes[1].position.z = 0.01;
    this.group.add(...this.#meshes);
    this.group.position.z = 1.8;
  }

  /** @param points the path of the brush in the world */
  set(points) {
    this.#meshes.forEach((mesh, i) => {
      mesh.geometry.dispose();
      // A dab is a line that goes nowhere, which has only its round end.
      mesh.geometry = lineGeometry(points, (this.#r - i * RIM) * 2, { sides: 36 });
    });
  }

  /** @param wear how near it is to tearing, from 0 to 1 */
  strain(wear, realDt) {
    // Shown a moment late, so that it never flickers.
    this.#wear += (wear - this.#wear) * (1 - Math.exp(-realDt * 30));
    this.uniforms.wear.value = this.#wear;
  }

  dispose() {
    this.group.removeFromParent();
    for (const { geometry, material } of this.#meshes) {
      geometry.dispose();
      material.dispose();
    }
  }
}

function material(uniforms, rim) {
  return new THREE.ShaderMaterial({
    uniforms,
    defines: { RIM: rim ? 1 : 0 },
    transparent: true, // it writes depth, so that where the stroke crosses itself it isn't darker
    vertexShader: /* glsl */ `
      uniform float time;
      uniform float seed;
      uniform float wear;
      varying vec2 at;
      void main() {
        vec3 p = position;
        float shiver = 0.035 * smoothstep(0.05, 0.9, wear);
        p.x += shiver * sin(time * 61.0 + p.y * 9.0);
        p.y += shiver * sin(time * 53.0 + p.x * 9.0) - 0.05 * wear;
        at = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float seed;
      uniform float wear;
      varying vec2 at;
      ${NOISE_GLSL}
      vec3 rainbow(float t) { return 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }
      void main() {
        // Pearly colours that drift through it.
        float hue = noise(at * 1.7 + seed) + 0.25 * at.x - 0.18 * at.y + time * 0.05;
        vec3 pearl = mix(vec3(0.72, 0.74, 1.0), rainbow(hue), 0.38);
        vec3 c = mix(pearl, vec3(0.95, 0.12, 0.08), 0.85 * smoothstep(0.0, 0.5, wear));
        float alpha = RIM == 1 ? 0.95 : 0.72;
        if (RIM == 1) c *= vec3(0.62, 0.52, 0.8);
        // Two sizes of glitter. Each flake has its own colour and catches the light at its own moment.
        for (int k = 0; k < 2 * (1 - RIM); k++) {
          vec2 grid = at * (k == 0 ? 11.0 : 21.0) + seed + float(k) * 7.3;
          vec2 cell = floor(grid);
          vec2 place = vec2(hash(cell), hash(cell + 19.7)) * 0.6 + 0.2;
          float kind = hash(cell + 5.1);
          float glint = pow(0.5 + 0.5 * sin(time * (1.2 + 2.6 * kind) + kind * 40.0), 5.0);
          float size = (k == 0 ? 0.24 : 0.2) * step(0.35, kind);
          vec2 d = abs(fract(grid) - place);
          float flake = 1.0 - smoothstep(size * 0.8, size, d.x + d.y);
          vec3 foil = mix(rainbow(kind * 3.0 + 0.1) * 0.75 + 0.1, vec3(1.0), glint);
          c = mix(c, foil, flake);
          alpha = max(alpha, flake * (0.75 + 0.25 * glint));
        }
        // Holes open up in it before it tears.
        if (noise(at * 13.0 + seed) < 0.62 * smoothstep(0.35, 1.0, wear)) discard;
        gl_FragColor = vec4(c, alpha);
        #include <colorspace_fragment>
      }`,
  });
}
