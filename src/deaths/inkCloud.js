import * as THREE from 'three';
import { NOISE_GLSL, page } from '../art/page.js';

const MOST = 9; // plumes in one cloud
const WIDTH = 7; // metres that it can spread over
const HEIGHT = 5.6;
const CELLS = [35, 28]; // of the map of where there is water
const MAP_EVERY = 0.15; // seconds
const LIFE = 7; // seconds until the water is clear again
const CLEARING = 3.5; // how many of those it takes to clear
const ORDER = 16; // over all the water, which it tints further

/**
 * Ink that spreads out in water: soft plumes that curl, sink and thin out, black with blue and
 * orange at the edges where it is thin. It only shows where there is water.
 */
export class InkCloud {
  #plumes = [];
  #age = 0;
  #sinceMap = Infinity;

  constructor(root, isUnderWater, { x, y }) {
    this.isUnderWater = isUnderWater;
    this.corner = { x: x - WIDTH / 2, y: y - HEIGHT * 0.55 };
    const [w, h] = CELLS;
    this.map = new THREE.DataTexture(new Uint8Array(w * h), w, h, THREE.RedFormat);
    this.map.unpackAlignment = 1;
    this.map.minFilter = this.map.magFilter = THREE.LinearFilter;
    this.uniforms = {
      plumes: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, // x, y, radius, ink
      tints: { value: new Float32Array(MOST) },
      age: { value: 0 },
      seed: { value: Math.random() * 30 },
      drain: page.drain,
      water: { value: this.map },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
      vertexShader: /* glsl */ `
        varying vec2 at;
        varying vec2 spot;
        void main() {
          at = position.xy;
          spot = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec4 plumes[${MOST}];
        uniform float tints[${MOST}];
        uniform float age;
        uniform float seed;
        uniform float drain;
        uniform sampler2D water;
        varying vec2 at;
        varying vec2 spot;
        ${NOISE_GLSL}

        // Flows around the hills and dips of some noise, so it curls and never bunches up.
        vec2 curl(vec2 p) {
          float e = 0.06;
          float x = cloudy(p + vec2(0.0, e)) - cloudy(p - vec2(0.0, e));
          float y = cloudy(p + vec2(e, 0.0)) - cloudy(p - vec2(e, 0.0));
          return vec2(x, -y) / (2.0 * e);
        }

        void main() {
          float wet = smoothstep(0.35, 0.65, texture2D(water, spot).r);
          if (wet <= 0.0) discard;
          // Look up where the ink here came from. It winds itself up as time goes by.
          float wound = 0.34 * (1.0 - exp(-age * 0.9));
          vec2 p = at;
          p -= wound * curl(p * 0.9 + seed + vec2(0.0, age * 0.05));
          p -= wound * 0.45 * curl(p * 2.3 + seed * 1.7 - vec2(0.0, age * 0.09));
          p -= wound * 0.16 * curl(p * 5.5 + seed);
          float black = 0.0;
          float orange = 0.0;
          for (int i = 0; i < ${MOST}; i++) {
            vec4 plume = plumes[i];
            if (plume.w <= 0.0) continue;
            vec2 d = (p - plume.xy) / plume.z;
            d.y *= d.y > 0.0 ? 0.75 : 1.0; // trails above it, because it sinks
            float ink = plume.w * exp(-dot(d, d) * 1.6);
            black += ink * (1.0 - tints[i]);
            orange += ink * tints[i];
          }
          // Threads of thick and thin ink.
          float threads = 0.3 + 1.25 * smoothstep(0.2, 0.8, noise(p * vec2(6.0, 2.6) + seed));
          black *= threads;
          orange *= 0.5 + threads * 0.8;
          float thick = 1.0 - exp(-black * 1.35);
          // Black ink is a mix. Its blue travels furthest, so that is what thin ink shows.
          vec3 c = mix(vec3(1.0), vec3(0.36, 0.42, 0.78), smoothstep(0.02, 0.4, black));
          c = mix(c, vec3(0.10, 0.10, 0.17), thick * thick);
          c *= mix(vec3(1.0), vec3(1.0, 0.5, 0.34), (1.0 - exp(-orange * 1.9)) * (1.0 - thick * 0.5));
          // The rim is a touch darker, as where a wash of ink stops.
          float rim = smoothstep(0.05, 0.1, black) * (1.0 - smoothstep(0.1, 0.2, black));
          c *= 1.0 - 0.13 * rim;
          c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), drain);
          gl_FragColor = vec4(mix(vec3(1.0), c, wet), 1.0);
        }`,
    });
    const quad = new THREE.PlaneGeometry(WIDTH, HEIGHT).translate(WIDTH / 2, HEIGHT / 2, 0);
    this.mesh = new THREE.Mesh(quad, material);
    this.mesh.position.set(this.corner.x, this.corner.y, 4.5);
    this.mesh.renderOrder = ORDER;
    root.add(this.mesh);
  }

  /** Ink comes out at a place, some seconds from now. color is 0 for black or 1 for orange. */
  add(x, y, { delay = 0, size = 1, color = 0 }) {
    this.#plumes.push({
      x: x - this.corner.x, y: y - this.corner.y, delay, size, color,
      vx: (Math.random() - 0.5) * 0.5, vy: -0.1 - Math.random() * 0.35,
    });
  }

  update(dt) {
    this.#age += dt;
    this.uniforms.age.value = this.#age;
    const clear = Math.min(1, Math.max(0, (LIFE - this.#age) / CLEARING));
    this.#plumes.slice(0, MOST).forEach((plume, i) => {
      const age = this.#age - plume.delay;
      if (age > 0) {
        const slow = Math.exp(-dt * 0.55);
        plume.vx *= slow;
        plume.vy *= slow;
        plume.x += plume.vx * dt;
        plume.y += plume.vy * dt;
      }
      const radius = plume.size * (0.14 + 0.42 * Math.sqrt(Math.max(0, age)));
      // The same ink over a larger area, so it gets thinner. It takes a moment to come out.
      const ink = age > 0 ? Math.min(1, age / 0.5) * Math.min(1.2, (0.3 * plume.size) / radius) * clear ** 1.5 : 0;
      this.uniforms.plumes.value[i].set(plume.x, plume.y, radius, ink);
      this.uniforms.tints.value[i] = plume.color;
    });
    this.#sinceMap += dt;
    if (this.#sinceMap > MAP_EVERY) this.#findWater();
  }

  #findWater() {
    this.#sinceMap = 0;
    const [w, h] = CELLS;
    const { data } = this.map.image;
    for (let i = 0; i < data.length; i++) {
      const x = this.corner.x + (((i % w) + 0.5) / w) * WIDTH;
      const y = this.corner.y + ((Math.floor(i / w) + 0.5) / h) * HEIGHT;
      data[i] = this.isUnderWater({ x, y }) ? 255 : 0;
    }
    this.map.needsUpdate = true;
  }

  get done() {
    return this.#age >= LIFE;
  }

  dispose() {
    this.map.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
