import * as THREE from 'three';
import { lineGeometry } from '../art/lines.js';
import { NOISE_GLSL, page } from '../art/page.js';

const RIM = 0.05; // metres of thin, bluish fluid around the edge
const ABOVE = 2.5; // over the ground and all drawings, but under the player, while it is being brushed on
const BELOW = -0.6; // behind the ground once that is erased, so there it only shows in the hole
const DRY_TIME = 2.5; // seconds

/** Correction fluid on the page: thick white with the streaks of a brush in it. */
export class WhiteoutArt {
  group = new THREE.Group();
  #rim = fluid(0xd5dbe6, 0);
  #body = fluid(0xffffff, 1);
  #width;

  constructor(width) {
    this.#width = width;
    this.group.add(new THREE.Mesh(new THREE.BufferGeometry(), this.#rim), new THREE.Mesh(new THREE.BufferGeometry(), this.#body));
    this.group.children[1].position.z = 0.002;
    this.lift(true);
  }

  /** Show it along these points. */
  set(points) {
    const [a, b] = [points[0], points.reduce((far, p) => (Math.hypot(p.x - points[0].x, p.y - points[0].y) > Math.hypot(far.x - points[0].x, far.y - points[0].y) ? p : far))];
    this.#body.uniforms.turn.value = Math.atan2(b.y - a.y, b.x - a.x);
    [this.#width, this.#width - RIM * 2].forEach((width, i) => {
      const mesh = this.group.children[i];
      mesh.geometry.dispose();
      mesh.geometry = lineGeometry(points, width);
    });
  }

  /** On top of the ground, or behind it. */
  lift(isAbove) {
    this.group.position.z = isAbove ? ABOVE : BELOW;
  }

  /** Lose some gloss. */
  dry(seconds) {
    const { wet } = this.#body.uniforms;
    if (wet.value > 0) wet.value = Math.max(0, wet.value - seconds / DRY_TIME);
  }

  dispose() {
    this.group.removeFromParent();
    for (const { geometry, material } of this.group.children) {
      geometry.dispose();
      material.dispose();
    }
  }
}

function fluid(color, wet) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) },
      wet: { value: wet },
      turn: { value: 0 }, // which way it was brushed
      time: page.time,
      seed: { value: Math.random() * 40 },
    },
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        vec3 p = position;
        // An edge that isn't quite even, but doesn't boil like ink: it is a thick crust.
        p.x += 0.018 * sin(p.y * 7.3) + 0.012 * sin(p.y * 17.1 + p.x * 3.0);
        p.y += 0.018 * sin(p.x * 6.7) + 0.012 * sin(p.x * 15.7 - p.y * 4.0);
        at = p.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float wet;
      uniform float turn;
      uniform float seed;
      varying vec2 at;
      ${NOISE_GLSL}
      void main() {
        vec2 along = vec2(cos(turn), sin(turn));
        vec2 p = vec2(dot(at, along), dot(at, vec2(-along.y, along.x))) + seed;
        // Bristles leave ridges, lit from above.
        float bend = 0.12 * noise(p * vec2(1.1, 0.6));
        float ridges = noise(vec2(p.x * 0.7, (p.y + bend) * 17.0));
        float lumps = noise(p * vec2(1.6, 4.0));
        vec3 c = color * (1.0 - 0.13 * smoothstep(0.55, 0.95, ridges) - 0.05 * lumps);
        c = mix(c, vec3(0.80, 0.87, 1.0), wet * 0.35 * smoothstep(0.25, 0.75, lumps));
        c = mix(c, vec3(1.0), wet * smoothstep(0.7, 0.78, noise(p * vec2(1.3, 6.0) + 9.0)));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
