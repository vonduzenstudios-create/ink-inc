import * as THREE from 'three';
import { fillGeometry, lineGeometry, lineMaterial, outlinedShape } from './lines.js';
import { DRAIN_GLSL, page } from './page.js';
import { APPLE, DOOR, GRASS, INK, PINE, SNOW } from './palette.js';

/*
 * What a level with `holiday` looks like: falling snow, strings of lights and a moon, and a wreath on
 * the exit. What lies on the ground is in src/core/snowCover.js, and the evening sky is in page.js. All of it is only for looks.
 */

const AREA = { width: 40, height: 22 }; // enough to fill the view when zoomed out
const FALL_SPEED = 1.9;
const FLAKES = 0.36; // on each square metre when it snows as hard as it can
const FLAKE_DEPTH = -6;

const BULBS = [APPLE, DOOR, 0x4f8fd8, GRASS, 0xff8fc0];
const BULB_SPACING = 0.95;
const SAG = 0.13; // of a string's length between two nails
const LIGHTS_DEPTH = -2;
const MOON_DEPTH = -7;
const SNOWMAN_DEPTH = -1.5;

/** Everything of a level's `holiday` that hangs or falls behind the game: { snow, lights, moon, snowmen }. */
export class HolidayArt {
  group = new THREE.Group();
  #snowfall = null;

  constructor({ indoors = false, snow = indoors ? 0 : 0.5, lights = [], moon = null, snowmen = [] }) {
    if (snow) {
      this.#snowfall = new Snowfall(snow);
      this.group.add(this.#snowfall.mesh);
    }
    for (const string of lights) this.group.add(stringOfLights(string));
    if (moon) this.group.add(moonArt(moon));
    for (const snowman of snowmen) this.group.add(snowmanArt(snowman));
  }

  /** dt is game time, so the snow hangs still while time does. */
  render(dt) {
    this.#snowfall?.render(dt);
  }
}

/** Flakes that sway down behind everything. amount runs from 0 to 1. */
class Snowfall {
  #uniforms = { fallen: { value: new THREE.Vector2() }, sway: { value: 0 }, drain: page.drain };

  constructor(amount) {
    const count = Math.round(FLAKES * AREA.width * AREA.height * amount);
    const position = [];
    const seed = [];
    const index = [];
    for (let i = 0; i < count; i++) {
      const at = [((i * 0.61803) % 1) * AREA.width, ((i * 0.75488) % 1) * AREA.height, (i * 0.569) % 1];
      for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        position.push(...corner, 0);
        seed.push(...at);
      }
      const o = i * 4;
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.#uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 seed;
        uniform vec2 fallen;
        uniform float sway;
        varying vec2 at;
        varying float kind;
        void main() {
          vec2 area = vec2(${AREA.width.toFixed(1)}, ${AREA.height.toFixed(1)});
          vec2 middle = inverse(viewMatrix)[3].xy;
          float near = 0.55 + 0.45 * seed.z; // the bigger ones look nearer, and fall faster
          vec2 p = seed.xy + fallen * near;
          p.x += 0.45 * sin(sway * (0.7 + seed.z) + seed.x * 5.0);
          p = middle + mod(p - middle, area) - area / 2.0; // the same snow, wherever the view goes
          float turn = sway * (seed.z - 0.5) * 1.6 + seed.x;
          at = position.xy;
          kind = seed.z;
          float size = mix(0.06, 0.2, seed.z * seed.z);
          p += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, ${FLAKE_DEPTH.toFixed(1)}, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 at;
        varying float kind;
        ${DRAIN_GLSL}
        void main() {
          float far = length(at);
          float ink;
          float inside = 0.0;
          if (kind > 0.72) {
            // A star with six arms, and a small bar across each.
            float turn = mod(atan(at.y, at.x) + 0.5236, 1.0472) - 0.5236;
            vec2 arm = far * vec2(cos(turn), abs(sin(turn)));
            float bar = max(abs(arm.x - 0.62 - arm.y * 0.7) - 0.07, arm.y - 0.26);
            ink = 1.0 - smoothstep(0.0, 0.05, min(max(arm.y - 0.075, far - 0.95), bar));
          } else {
            ink = smoothstep(0.55, 0.65, far) * (1.0 - smoothstep(0.88, 1.0, far));
            inside = 1.0 - smoothstep(0.55, 0.65, far);
          }
          vec3 c = mix(vec3(0.24, 0.52, 0.84), vec3(1.0), inside);
          gl_FragColor = vec4(drained(c), max(ink * 0.62, inside));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
  }

  render(dt) {
    // It falls the way that things do, also on a tipped page.
    this.#uniforms.fallen.value.addScaledVector(page.down.value, FALL_SPEED * dt);
    this.#uniforms.sway.value += dt;
  }
}

/** Coloured bulbs that twinkle on a wire, which sags between each two of its nails: [[x, y], ...]. */
function stringOfLights(nails) {
  const group = new THREE.Group();
  const wire = [];
  for (let i = 0; i + 1 < nails.length; i++) {
    const [[ax, ay], [bx, by]] = [nails[i], nails[i + 1]];
    const length = Math.hypot(bx - ax, by - ay);
    const n = Math.max(6, Math.ceil(length / 0.3));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n;
      wire.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t - 4 * t * (1 - t) * SAG * length });
    }
  }
  const line = lineGeometry(wire, 0.055);
  group.add(new THREE.Mesh(line, lineMaterial(INK)));

  const { distances, length } = line.userData.path;
  const bulbs = [];
  for (let d = BULB_SPACING / 2; d < length; d += BULB_SPACING) {
    const i = Math.max(1, distances.findIndex((far) => far >= d));
    const t = (d - distances[i - 1]) / (distances[i] - distances[i - 1] || 1);
    bulbs.push({ x: wire[i - 1].x + (wire[i].x - wire[i - 1].x) * t, y: wire[i - 1].y + (wire[i].y - wire[i - 1].y) * t });
  }
  const glass = Array.from({ length: 13 }, (_, i) => {
    const t = Math.PI / 2 + 0.45 + ((Math.PI * 2 - 0.9) * i) / 12;
    return { x: Math.cos(t) * 0.12, y: Math.sin(t) * 0.16 - 0.24 };
  });
  bulbs.forEach(({ x, y }, i) => {
    const outline = lineGeometry(glass, 0.045, { closed: true, sides: 6 });
    const material = bulbMaterial(BULBS[i % BULBS.length], i * 2.4);
    const parts = [[new THREE.PlaneGeometry(1.5, 1.5).translate(0, -0.24, 0), material.halo, -0.02], [fillGeometry(glass), material.glass, 0.01], [outline, lineMaterial(INK), 0.02]];
    for (const [geometry, look, z] of parts) {
      const mesh = new THREE.Mesh(geometry, look);
      mesh.position.set(x, y, z);
      group.add(mesh);
    }
  });
  group.position.z = LIGHTS_DEPTH;
  return group;
}

function bulbMaterial(color, phase) {
  const make = (body, extra = {}) => new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, time: page.time, drain: page.drain, phase: { value: phase } },
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        at = position.xy + vec2(0.0, 0.24);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float time;
      uniform float phase;
      varying vec2 at;
      ${DRAIN_GLSL}
      void main() {
        float lit = (0.55 + 0.45 * sin(time * 1.7 + phase)) * (1.0 - drain);
        ${body}
        #include <colorspace_fragment>
      }`,
    ...extra,
  });
  return {
    halo: make('float near = max(0.0, 1.0 - length(at) / 0.75);\n gl_FragColor = vec4(color, near * near * 0.55 * lit);', { transparent: true, depthWrite: false }),
    glass: make('gl_FragColor = vec4(drained(mix(color * 0.75, mix(color, vec3(1.0), 0.45), lit)), 1.0);'),
  };
}

/** A crescent with its middle at (x, y), in a ring of its own light. */
function moonArt({ x, y, r = 1.6 }) {
  const group = new THREE.Group();
  const [open, bite] = [0.95, 0.62]; // half the angle that is missing, and how deep that goes
  const n = 28;
  const outer = Array.from({ length: n + 1 }, (_, i) => open + ((Math.PI * 2 - 2 * open) * i) / n).map((t) => ({ x: Math.cos(t) * r, y: Math.sin(t) * r }));
  const [from, to] = [outer.at(-1), outer[0]];
  const inner = Array.from({ length: n - 1 }, (_, i) => (i + 1) / n).map((t) => ({
    x: from.x - Math.sin(Math.PI * t) * r * bite * 1.75, y: from.y + (to.y - from.y) * t,
  }));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(r * 7, r * 7), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { drain: page.drain },
    vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 at;
      ${DRAIN_GLSL}
      void main() {
        float near = max(0.0, 1.0 - length(at));
        gl_FragColor = vec4(drained(vec3(1.0, 0.93, 0.66)), near * near * 0.75);
        #include <colorspace_fragment>
      }`,
  }));
  glow.position.z = -0.1;
  group.add(glow, outlinedShape([...outer, ...inner], DOOR, { movable: true, line: 0.13, inner: 0.05, gap: 0.16 }));
  group.rotation.z = 0.35;
  group.position.set(x, y, MOON_DEPTH);
  return group;
}

/** A snowman that stands on the ground at (x, y), h high up to the brim of its hat. With `way: -1` it looks to the left. */
function snowmanArt({ x, y, h = 2.4, way = 1, scarf = APPLE }) {
  const group = new THREE.Group();
  const circle = (cx, cy, r) => Array.from({ length: 30 }, (_, i) => (i / 30) * Math.PI * 2).map((t) => ({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r * 0.94 }));
  const part = (shape, z) => {
    shape.position.z = z;
    group.add(shape);
  };
  const line = (points, width, color, z) => {
    const mesh = new THREE.Mesh(lineGeometry(points.map(([px, py]) => ({ x: px * h, y: py * h })), width * h), lineMaterial(color));
    part(mesh, z);
  };
  for (const side of [-1, 1]) line([[side * 0.15, 0.52], [side * 0.36, 0.68], [side * 0.42, 0.8]], 0.035, INK, 0);
  for (const side of [-1, 1]) line([[side * 0.36, 0.68], [side * 0.48, 0.69]], 0.028, INK, 0);
  [[0.21, 0.27], [0.51, 0.19], [0.8, 0.145]].forEach(([at, r], i) => part(outlinedShape(circle(0, at * h, r * h), SNOW, { fill: 0xffffff, line: 0.05 * h, inner: 0.02 * h, gap: 0.05 * h }), 0.05 + i * 0.05));
  line([[-0.13, 0.665], [0, 0.635], [0.13, 0.665]], 0.075, INK, 0.2);
  line([[way * -0.07, 0.65], [way * -0.13, 0.5]], 0.07, INK, 0.2);
  line([[-0.13, 0.665], [0, 0.635], [0.13, 0.665]], 0.045, scarf, 0.21);
  line([[way * -0.07, 0.65], [way * -0.13, 0.5]], 0.04, scarf, 0.21);
  for (const [px, py] of [[way * 0.0, 0.85], [way * 0.085, 0.85], [0, 0.55], [0, 0.44]]) line([[px, py], [px, py + 0.002]], 0.035, INK, 0.22);
  line([[way * 0.045, 0.805], [way * 0.2, 0.785]], 0.05, INK, 0.23);
  line([[way * 0.045, 0.805], [way * 0.19, 0.786]], 0.027, 0xf08a32, 0.24);
  line([[-0.17, 0.935], [0.17, 0.935]], 0.045, INK, 0.25);
  part(outlinedShape([[-0.105, 0.94], [0.105, 0.94], [0.115, 1.14], [-0.115, 1.14]].map(([px, py]) => ({ x: px * h, y: py * h })), scarf, { fill: 0x3a3d48, line: 0.035 * h, inner: 0.015 * h, gap: 0.04 * h }), 0.26);
  group.position.set(x, y, SNOWMAN_DEPTH);
  return group;
}

/** A wreath with a red bow, around (0, 0). */
export function wreathArt(r = 0.3) {
  const group = new THREE.Group();
  const add = (geometry, color, z) => {
    const mesh = new THREE.Mesh(geometry, lineMaterial(color));
    mesh.position.z = z;
    group.add(mesh);
  };
  const ring = (wave) => Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * Math.PI * 2;
    const far = r + wave * Math.sin(t * 10);
    return { x: Math.cos(t) * far, y: Math.sin(t) * far };
  });
  add(lineGeometry(ring(0.025), 0.24, { closed: true }), INK, 0);
  add(lineGeometry(ring(0.025), 0.15, { closed: true }), PINE, 0.01);
  for (const t of [0.4, 1.4, 2.5, 3.5, 5.9]) add(lineGeometry([{ x: Math.cos(t) * r, y: Math.sin(t) * r }], 0.08), APPLE, 0.02);
  for (const side of [-1, 1]) {
    const loop = [[0, 0], [0.22, 0.13], [0.24, -0.09]].map(([x, y]) => ({ x: side * x, y: y - r }));
    add(fillGeometry(side > 0 ? loop.toReversed() : loop), APPLE, 0.03);
    add(lineGeometry(loop, 0.05, { closed: true }), INK, 0.04);
  }
  return group;
}

/** A small heap of snow on something flat from one x to another. */
export function capArt(from, to, y) {
  const wide = to - from;
  const top = Array.from({ length: 13 }, (_, i) => i / 12).map((t) => ({ x: from + wide * t, y: y + 0.06 + 0.24 * Math.sin(Math.PI * t) ** 0.5 * (1 + 0.16 * Math.sin(t * 9)) }));
  return outlinedShape([{ x: from, y: y - 0.06 }, { x: to, y: y - 0.06 }, ...top.toReversed()], 0xd3e6f6, { fill: 0xffffff, line: 0.09, inner: 0.05, gap: 0.08 });
}

