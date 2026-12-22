import * as THREE from 'three';
import { blobGeometry } from '../art/blob.js';
import { fillGeometry, inset, lineGeometry, lineMaterial } from '../art/lines.js';
import { page } from '../art/page.js';
import { hatch, lineMass } from './geometry.js';
import { nearestOn } from './parts.js';

const CORE_SHARE = 0.3; // width of the coloured core, compared to the line
const DRY_SECONDS = 2.6;
const POOL_START = 0.55; // radius of the blot where the pen first pauses, compared to the line's width
const POOL_FULL = 1.1;
const STRAINED = new THREE.Color(0xe0392b);

/**
 * What was poured into a shape. It covers the whole inside, and gets darker as `share` goes
 * from 0 to 1. kind is one of three layers: the FLAT colour, the HATCH lines of heavy ink, or the GLARE that
 * makes gas look like it is in a balloon. Gas also has bubbles, which always rise up the page.
 */
const [FLAT, HATCH, GLARE] = [0, 1, 2];

function fillMaterial(kind, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, time: page.time },
    transparent: true,
    depthWrite: false,
    defines: { KIND: kind },
    vertexShader: /* glsl */ `
      varying vec2 upright; // the place on the shape, but not turned along with it
      void main() {
        upright = mat2(modelMatrix) * position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 line;
      uniform vec3 core;
      uniform bool gas;
      uniform float time;
      uniform float share;
      varying vec2 upright;

      float random(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      /** Little rings, one in some of the squares of a grid that drifts up. */
      float bubbles() {
        vec2 p = (upright - vec2(0.0, time * 0.35)) / 0.42;
        vec2 square = floor(p);
        float pick = random(square);
        if (pick < 0.45) return 0.0;
        vec2 middle = 0.5 + 0.22 * vec2(sin(time * 1.6 + pick * 40.0), random(square + 7.0) * 2.0 - 1.0);
        float r = 0.09 + 0.14 * random(square + 3.0);
        return 1.0 - step(0.05, abs(length(p - square - middle) - r));
      }

      void main() {
        if (share <= 0.0) discard;
        #if KIND == ${FLAT}
          vec3 c = gas ? mix(mix(line, core, 0.55 * share * share), vec3(1.0), 0.75 * bubbles()) : line;
          float alpha = 0.1 + 0.9 * pow(share, 0.8);
        #elif KIND == ${HATCH}
          if (gas) discard;
          // The marks of a pen that went over the same place again and again.
          vec3 c = core;
          float alpha = smoothstep(0.55, 1.0, share);
        #else
          // Light comes from the upper left, however the shape is turned.
          float off = abs(atan(upright.y, upright.x) - 2.3);
          if (!gas || off > 0.62 || (off > 0.36 && upright.y > -upright.x)) discard;
          vec3 c = vec3(1.0);
          float alpha = 0.3 + 0.7 * share;
        #endif
        gl_FragColor = vec4(c, alpha);
        #include <colorspace_fragment>
      }`,
  });
}

/** Artwork for one line of ink: a bold black line with a thin core that shows the kind of ink. */
export class StrokeArt {
  group = new THREE.Group();
  #age = 0;
  #points = [];
  #hubs = []; // axles: { meshes, i, along, off }, their place seen from piece i of the line
  #pools = []; // ink that gathered where the pen paused
  #fill = {
    share: { value: 0 },
    line: { value: new THREE.Color() },
    core: { value: new THREE.Color() },
    gas: { value: false },
  };

  constructor(ink) {
    this.ink = ink;
    this.dryColor = new THREE.Color(ink.core);
    this.wetColor = new THREE.Color(ink.line);
    // Your ink keeps its colour when the rest of the page drains.
    this.coreMaterial = lineMaterial(ink.core, { vivid: true });
    this.lineMaterial = lineMaterial(ink.line, { vivid: true });
    this.group.position.z = 2;
  }

  /** local means the points are now relative to the line's body, which keeps their order. */
  setShape({ points, closed }, { local = false } = {}) {
    this.#clear();
    this.#points = points;
    this.#movePools(points, local);
    this.#moveHubs();
    if (closed) {
      // These only show where ink has been poured in.
      this.#add(fillGeometry(points), fillMaterial(FLAT, this.#fill), 0);
      const shading = fillMaterial(HATCH, this.#fill);
      for (const line of hatch(points, 0.26)) this.#add(lineGeometry(line, 0.03), shading, 0.01);
      this.#addGlare(points);
    }
    this.#add(lineGeometry(points, this.ink.width, { closed }), this.lineMaterial, 0.02);
    this.#add(lineGeometry(points, this.ink.width * CORE_SHARE, { closed }), this.coreMaterial, 0.03);
  }

  /** A bright curve along the inside of the outline. It is drawn around the middle of the shape. */
  #addGlare(points) {
    const { centre } = lineMass(points, this.ink.width, true);
    const around = inset(points, this.ink.width / 2 + 0.16).map(({ x, y }) => ({ x: x - centre.x, y: y - centre.y }));
    const glare = this.#add(lineGeometry(around, 0.09, { closed: true }), fillMaterial(GLARE, this.#fill), 0.01);
    glare.position.set(centre.x, centre.y, 0.01);
  }

  /** Draw an axle at a point on the line. It stays there when the line gets another shape. */
  addHub(at) {
    const dot = [{ x: 0, y: 0 }];
    const meshes = [
      this.#add(lineGeometry(dot, this.ink.width + 0.16), this.lineMaterial, 0.04),
      this.#add(lineGeometry(dot, 0.14), this.coreMaterial, 0.05),
    ];
    const near = nearestOn({ points: this.#points, closed: false }, at).i;
    const i = Math.min(near, this.#points.length - 2);
    const { x, y, cos, sin } = this.#pieceAt(i);
    const [dx, dy] = [at.x - x, at.y - y];
    this.#hubs.push({ meshes, i, along: dx * cos + dy * sin, off: dy * cos - dx * sin });
    this.#moveHubs();
  }

  #moveHubs() {
    for (const { meshes, i, along, off } of this.#hubs) {
      const { x, y, cos, sin } = this.#pieceAt(i);
      for (const { position } of meshes) {
        position.x = x + along * cos - off * sin;
        position.y = y + along * sin + off * cos;
      }
    }
  }

  /** Where a straight piece of the line starts, and which way it goes. */
  #pieceAt(i) {
    const [a, b] = [this.#points[i], this.#points[i + 1]];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: a.x, y: a.y, cos: (b.x - a.x) / length, sin: (b.y - a.y) / length };
  }

  clearHubs() {
    for (const mesh of this.#hubs.flatMap(({ meshes }) => meshes)) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.#hubs = [];
  }

  /** @param share how full the shape is, from 0 to 1 */
  showFill({ share, ink }) {
    const { line, core, gas } = this.#fill;
    this.#fill.share.value = ink ? share : 0;
    if (!ink) return;
    line.value.set(ink.line);
    core.value.set(ink.core);
    gas.value = Boolean(ink.lift);
    // The outline of a balloon takes on the colour of its gas.
    this.dryColor.set(gas.value ? ink.core : this.ink.core);
    if (this.#age >= DRY_SECONDS) this.coreMaterial.uniforms.color.value.copy(this.dryColor);
  }

  /** Let ink gather where the pen is resting. */
  pool(at, dt) {
    let pool = this.#pools.at(-1);
    if (pool?.x !== at.x || pool?.y !== at.y) {
      const mesh = this.#add(blobGeometry([{ x: 0, y: 0, r: 1 }], 0.09), this.lineMaterial, 0.025);
      pool = { mesh, x: at.x, y: at.y, r: POOL_START * this.ink.width, share: 0 };
      this.#pools.push(pool);
      mesh.position.set(at.x, at.y, 0.025);
    }
    pool.r += (POOL_FULL * this.ink.width - pool.r) * (1 - Math.exp(-dt * 1.6));
    pool.mesh.scale.set(pool.r, pool.r, 1);
  }

  #movePools(points, local) {
    for (const pool of this.#pools) {
      if (!local) {
        let near = 0;
        const gap = (p) => Math.hypot(p.x - pool.x, p.y - pool.y);
        points.forEach((p, i) => gap(p) < gap(points[near]) && (near = i));
        pool.share = near / (points.length - 1 || 1);
      }
      const { x, y } = points[Math.round(pool.share * (points.length - 1))];
      pool.mesh.position.set(x, y, 0.025);
    }
  }

  /** Fresh ink glistens, then dries. Returns false once it is dry. */
  dry(dt) {
    this.#age += dt;
    const t = Math.min(1, this.#age / DRY_SECONDS);
    this.coreMaterial.uniforms.color.value.lerpColors(this.wetColor, this.dryColor, t * t);
    this.lineMaterial.uniforms.wet.value = this.coreMaterial.uniforms.wet.value = 1 - t;
    return t < 1;
  }

  /** Give the core another colour. */
  tint(color) {
    for (const kept of [this.wetColor, this.dryColor, this.coreMaterial.uniforms.color.value]) kept.set(color);
  }

  /** Redden the core of a line as it gets close to snapping. */
  showStrain(strain) {
    const t = Math.min(1, Math.max(0, strain * 1.4 - 0.4));
    this.coreMaterial.uniforms.color.value.lerpColors(this.dryColor, STRAINED, t);
  }

  dispose() {
    this.#hubs = [];
    this.#pools = [];
    this.#clear();
    this.group.removeFromParent();
    this.lineMaterial.dispose();
    this.coreMaterial.dispose();
  }

  #add(geometry, material, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    this.group.add(mesh);
    return mesh;
  }

  #clear() {
    const kept = this.#hubs.flatMap(({ meshes }) => meshes);
    for (const mesh of [...this.group.children]) {
      if (kept.includes(mesh) || this.#pools.some((pool) => pool.mesh === mesh)) continue;
      const { geometry, material } = mesh;
      mesh.removeFromParent();
      geometry.dispose();
      if (material !== this.lineMaterial && material !== this.coreMaterial) material.dispose();
    }
  }
}
