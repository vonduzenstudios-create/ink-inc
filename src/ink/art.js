import * as THREE from 'three';
import { blobGeometry } from '../art/blob.js';
import { fillGeometry, inset, lineGeometry, lineMaterial } from '../art/lines.js';
import { page } from '../art/page.js';
import { MAX_BLOTS } from './fill.js';
import { hatch, lineMass } from './geometry.js';

const CORE_SHARE = 0.3; // width of the coloured core, compared to the line
const DRY_SECONDS = 2.6;
const POOL_START = 0.55; // radius of the blot where the pen first pauses, compared to the line's width
const POOL_FULL = 1.1;
const STRAINED = new THREE.Color(0xe0392b);

/**
 * What was poured into a shape. It only shows inside a set of round, slightly ragged blots.
 * kind is one of three layers: the FLAT colour, the HATCH lines of heavy ink, or the GLARE that
 * makes gas look like it is in a balloon. Gas also has bubbles, which always rise up the page.
 */
const [FLAT, HATCH, GLARE] = [0, 1, 2];

function fillMaterial(kind, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, time: page.time },
    defines: { KIND: kind },
    vertexShader: /* glsl */ `
      varying vec2 at;
      varying vec2 upright; // the same place, but not turned along with the shape
      void main() {
        at = position.xy;
        upright = mat2(modelMatrix) * at;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 line;
      uniform vec3 core;
      uniform bool gas;
      uniform float time;
      uniform vec3 blots[${MAX_BLOTS}];
      uniform vec2 middle;
      varying vec2 at;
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
        bool inked = false;
        for (int i = 0; i < ${MAX_BLOTS}; i++) {
          vec2 d = at + middle - blots[i].xy;
          float angle = atan(d.y, d.x);
          float ragged = 1.0 + 0.05 * sin(angle * 7.0) + 0.04 * sin(angle * 12.0 + 1.0);
          if (blots[i].z > 0.0 && length(d) < blots[i].z * ragged) inked = true;
        }
        if (!inked) discard;
        #if KIND == ${FLAT}
          vec3 c = gas ? mix(line, vec3(1.0), 0.75 * bubbles()) : line;
        #elif KIND == ${HATCH}
          if (gas) discard;
          vec3 c = core;
        #else
          // Light comes from the upper left, however the shape is turned.
          float off = abs(atan(upright.y, upright.x) - 2.3);
          if (!gas || off > 0.62 || (off > 0.36 && upright.y > -upright.x)) discard;
          vec3 c = vec3(1.0);
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Artwork for one line of ink: a bold black line with a thin core that shows the kind of ink. */
export class StrokeArt {
  group = new THREE.Group();
  #age = 0;
  #hubs = [];
  #pools = []; // ink that gathered where the pen paused
  #fill = {
    blots: { value: Array.from({ length: MAX_BLOTS }, () => new THREE.Vector3()) },
    line: { value: new THREE.Color() },
    core: { value: new THREE.Color() },
    gas: { value: false },
    middle: { value: new THREE.Vector2() }, // where the layer's own middle lies on the shape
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
    this.#movePools(points, local);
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
    const uniforms = { ...this.#fill, middle: { value: new THREE.Vector2(centre.x, centre.y) } };
    const glare = this.#add(lineGeometry(around, 0.09, { closed: true }), fillMaterial(GLARE, uniforms), 0.01);
    glare.position.set(centre.x, centre.y, 0.01);
  }

  /** Draw an axle at a point on the line. */
  addHub(at) {
    const dot = [at];
    this.#hubs.push(
      this.#add(lineGeometry(dot, this.ink.width + 0.16), this.lineMaterial, 0.04),
      this.#add(lineGeometry(dot, 0.14), this.coreMaterial, 0.05),
    );
  }

  clearHubs() {
    for (const hub of this.#hubs) {
      hub.removeFromParent();
      hub.geometry.dispose();
    }
    this.#hubs = [];
  }

  showFill({ blots, ink }) {
    const { line, core, gas } = this.#fill;
    blots.forEach((b, i) => this.#fill.blots.value[i].set(b.x, b.y, b.r));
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
    for (const mesh of [...this.group.children]) {
      if (this.#hubs.includes(mesh) || this.#pools.some((pool) => pool.mesh === mesh)) continue;
      const { geometry, material } = mesh;
      mesh.removeFromParent();
      geometry.dispose();
      if (material !== this.lineMaterial && material !== this.coreMaterial) material.dispose();
    }
  }
}
