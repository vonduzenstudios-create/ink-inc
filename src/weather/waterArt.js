import * as THREE from 'three';
import { lineMaterial } from '../art/lines.js';
import { NOISE_GLSL, page } from '../art/page.js';
import { CLOUD, INK } from '../art/palette.js';
import { CELL } from './silhouette.js';

// Water is drawn over what floats in it, so that the parts under the surface turn blue. Dry
// spaces, such as the inside of a boat, are first marked in the stencil buffer and left out.
const DEPTH = 4;
const ORDER = { dry: 10, water: 11, line: 12, inside: 13 };
const COLUMN = 0.05; // metres between points of the drawn surface
const POOL_BIT = 2; // in the stencil buffer
const LINE = 0.13;
const INNER_LINE = 0.05;
const INNER_GAP = 0.17;

/** Blue marker that lets the page show through. Multiplies what is already there. */
export const WASH_GLSL = /* glsl */ `
  uniform float time;
  uniform float drain;
  uniform vec3 color;
  vec3 wash(vec2 p, float under, float drift) {
    float beat = mod(floor(time * 4.0), 32.0) * 0.37;
    vec2 at = vec2(p.x - drift, p.y);
    float streaks = noise(vec2(at.x * 0.55, at.y * 5.0)) * 0.6 + noise(vec2(at.x * 1.7, at.y * 13.0) + 3.1) * 0.4;
    float rim = 1.0 - smoothstep(0.1, 0.55 + 0.4 * noise(vec2(at.x * 1.3, 2.0)), under);
    float amount = 0.34 + 0.16 * streaks + 0.2 * rim + 0.05 * min(under, 4.0);

    // Small pen waves that drift along with the water.
    float row = floor(under / 0.8);
    float shift = at.x + hash(vec2(row, 1.0)) * 9.0;
    float cell = floor(shift / 2.4);
    float along = fract(shift / 2.4) * 2.4;
    float there = step(0.62, hash(vec2(cell, row + 5.0))) * step(0.5, under);
    float curve = 0.06 * sin(along * 7.5) + 0.012 * sin(along * 21.0 + beat);
    float off = abs(fract(under / 0.8) * 0.8 - 0.4 - curve);
    float ends = smoothstep(0.2, 0.5, along) * (1.0 - smoothstep(1.2, 1.7, along));
    amount += there * 0.42 * (1.0 - smoothstep(0.022 * ends, 0.022 * ends + 0.02, off)) * step(0.01, ends);

    vec3 c = mix(vec3(1.0), color, amount);
    return mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), drain);
  }`;

export const washUniforms = () => ({
  time: page.time,
  drain: page.drain,
  // Used as a plain screen colour, because it multiplies finished colours.
  color: { value: new THREE.Vector3((CLOUD >> 16) / 255, ((CLOUD >> 8) & 255) / 255, (CLOUD & 255) / 255) },
});

const multiply = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.DstColorFactor,
  blendDst: THREE.ZeroFactor,
};

function outsideDry(material) {
  return Object.assign(material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
}

/** Drawn outside dry spaces too, and marks where it is, so that drops in a hole beside it aren't drawn over it. */
function markPool(material) {
  return Object.assign(outsideDry(material), { stencilRef: 1 | POOL_BIT, stencilFuncMask: 1, stencilWriteMask: POOL_BIT, stencilZPass: THREE.ReplaceStencilOp });
}

/** For what must not cover a pool. */
export const outsidePools = { stencilWrite: true, stencilRef: POOL_BIT, stencilFuncMask: POOL_BIT, stencilFunc: THREE.NotEqualStencilFunc };

/** One pool: the wash, and a bold line with a thin blue one under it along the surface. */
class PoolArt {
  constructor(pool, root) {
    this.pool = pool;
    this.count = Math.ceil((pool.right - pool.x) / COLUMN) + 1;
    this.drift = { value: 0 };
    const { count } = this;
    const index = [];
    for (let i = 0; i + 1 < count; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    const strip = (attributes) => {
      const geometry = new THREE.BufferGeometry();
      for (const [name, size] of Object.entries(attributes)) {
        geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 2 * size), size));
      }
      geometry.setIndex(index);
      return geometry;
    };
    const add = (geometry, material, order, z) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      mesh.position.z = z;
      mesh.frustumCulled = false; // it changes shape all the time
      root.add(mesh);
      return mesh;
    };
    this.body = add(strip({ position: 3, under: 1 }), markPool(new THREE.ShaderMaterial({
      ...multiply,
      uniforms: { ...washUniforms(), drift: this.drift },
      vertexShader: /* glsl */ `
        attribute float under;
        varying vec2 at;
        varying float deep;
        void main() {
          at = position.xy;
          deep = under;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float drift;
        varying vec2 at;
        varying float deep;
        ${NOISE_GLSL}
        ${WASH_GLSL}
        void main() { gl_FragColor = vec4(wash(at, deep, drift), 1.0); }`,
    })), ORDER.water, DEPTH);
    const line = (color) => Object.assign(outsideDry(lineMaterial(color, { shimmer: 0.014 })), { transparent: true });
    const ribbon = { position: 3, along: 1, offset: 2 };
    this.inner = add(strip(ribbon), line(CLOUD), ORDER.line, DEPTH + 0.05);
    this.line = add(strip(ribbon), line(INK), ORDER.line, DEPTH + 0.06);
  }

  update(alpha, dt) {
    const { pool, count } = this;
    this.drift.value += pool.current * dt;
    const xs = [];
    const tops = [];
    const beds = [];
    for (let i = 0; i < count; i++) {
      const x = Math.min(pool.right, pool.x + i * COLUMN);
      xs.push(x);
      const bed = pool.floorAt(x);
      beds.push(bed);
      tops.push(Math.max(pool.surfaceAt(Math.min(x, pool.right - 1e-6), alpha), bed));
    }
    const { position, under } = this.body.geometry.attributes;
    for (let i = 0; i < count; i++) {
      position.setXYZ(i * 2, xs[i], tops[i], 0);
      position.setXYZ(i * 2 + 1, xs[i], beds[i], 0);
      under.setX(i * 2 + 1, tops[i] - beds[i]);
    }
    position.needsUpdate = under.needsUpdate = true;
    this.#ribbon(this.line, xs, tops, beds, LINE, 0);
    this.#ribbon(this.inner, xs, tops, beds, INNER_LINE, INNER_GAP);
  }

  #ribbon({ geometry }, xs, tops, beds, width, below) {
    const { position, along, offset } = geometry.attributes;
    for (let i = 0; i < xs.length; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(xs.length - 1, i + 1);
      const l = Math.hypot(xs[b] - xs[a], tops[b] - tops[a]) || 1;
      // Thins out to nothing where the water meets a beach.
      const half = (width / 2) * Math.min(1, Math.max(0, (tops[i] - beds[i] - below) / 0.12));
      const nx = (-(tops[b] - tops[a]) / l) * half;
      const ny = ((xs[b] - xs[a]) / l) * half;
      for (const [k, side] of [[0, 1], [1, -1]]) {
        position.setXYZ(i * 2 + k, xs[i] + nx * side, tops[i] - below + ny * side, 0);
        along.setX(i * 2 + k, xs[i] - xs[0]);
        offset.setXY(i * 2 + k, nx * side, ny * side);
      }
    }
    position.needsUpdate = along.needsUpdate = offset.needsUpdate = true;
  }
}

/** The insides of one object: kept clear of the pool, and showing the water that got in. */
class InsideArt {
  #meshes = [];
  #revision = null;

  constructor(root) {
    this.group = new THREE.Group();
    this.group.position.z = DEPTH;
    this.dryMaterial = new THREE.MeshBasicMaterial({
      colorWrite: false, depthWrite: false, depthTest: false, transparent: true,
      stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
    });
    root.add(this.group);
  }

  update({ silhouette, object }, weather, alpha) {
    const { art, pose } = object;
    const at = art ? art.position : pose;
    this.group.position.set(at.x, at.y, DEPTH);
    this.group.rotation.z = art ? art.rotation.z : pose.angle;
    if (this.#revision !== silhouette.revision) this.#rebuild(silhouette);
    for (const { hollow, material, mesh } of this.#meshes) {
      mesh.visible = hollow.water > 0.01;
      material.uniforms.level.value = at.y + silhouette.levelIn(hollow);
      // Once it is under water itself, it has no surface of its own.
      const x = at.x + hollow.lip.x * silhouette.cos - hollow.lip.y * silhouette.sin;
      const pool = weather.poolAt(x, at.y + hollow.spill);
      material.uniforms.edge.value = pool && hollow.water > hollow.capacity * 0.97 ? 0 : 1;
      material.uniforms.sunk.value = pool ? pool.surfaceAt(x, alpha) - material.uniforms.level.value : 0;
    }
  }

  #rebuild(silhouette) {
    this.#revision = silhouette.revision;
    this.clear();
    const sealed = silhouette.solid.filter((cell) => silhouette.isSealed(cell));
    const dry = [...sealed, ...silhouette.hollows.flatMap(({ cells }) => cells)];
    if (dry.length) this.#add(rowsOf(silhouette, silhouette.withRim(dry)), this.dryMaterial, ORDER.dry);
    for (const hollow of silhouette.hollows) {
      const material = new THREE.ShaderMaterial({
        ...multiply,
        uniforms: { ...washUniforms(), level: { value: 0 }, edge: { value: 1 }, sunk: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 at;
          void main() {
            vec4 p = modelMatrix * vec4(position, 1.0);
            at = p.xy;
            gl_Position = projectionMatrix * viewMatrix * p;
          }`,
        fragmentShader: /* glsl */ `
          uniform float level;
          uniform float edge;
          uniform float sunk;
          varying vec2 at;
          ${NOISE_GLSL}
          ${WASH_GLSL}
          void main() {
            float beat = mod(floor(time * 7.0), 64.0);
            float under = level + 0.02 * sin(at.x * 5.0 + beat * 2.4) - at.y;
            if (under < 0.0) discard;
            vec3 c = wash(at, under + max(sunk, 0.0) * (1.0 - edge), 0.0);
            if (edge > 0.5 && under < 0.08) c = vec3(0.08);
            gl_FragColor = vec4(c, 1.0);
          }`,
      });
      this.#meshes.push({ hollow, material, mesh: this.#add(rowsOf(silhouette, hollow.cells), material, ORDER.inside) });
    }
  }

  #add(geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  clear() {
    for (const mesh of [...this.group.children]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      if (mesh.material !== this.dryMaterial) mesh.material.dispose();
    }
    this.#meshes = [];
  }

  dispose() {
    this.clear();
    this.dryMaterial.dispose();
    this.group.removeFromParent();
  }
}

/** A flat geometry that covers some cells of a silhouette, with one strip for each run in a row. */
function rowsOf(silhouette, cells) {
  const sorted = [...cells].sort((a, b) => a - b);
  const position = [];
  const index = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (sorted[j + 1] === sorted[j] + 1 && sorted[j + 1] % silhouette.cols) j++;
    const [l, r] = [silhouette.xOf(sorted[i]) - CELL / 2, silhouette.xOf(sorted[j]) + CELL / 2];
    const y = silhouette.yOf(sorted[i]);
    const o = position.length / 3;
    position.push(l, y - CELL / 2, 0, r, y - CELL / 2, 0, r, y + CELL / 2, 0, l, y + CELL / 2, 0);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    i = j + 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Draws every pool, and keeps the insides of boats and bubbles dry. */
export class WaterArt {
  #insides = new Map(); // silhouette: InsideArt

  constructor(weather, root) {
    this.weather = weather;
    this.root = root;
    this.pools = weather.pools.map((pool) => new PoolArt(pool, root));
  }

  render(alpha, dt) {
    for (const pool of this.pools) pool.update(alpha, dt);
    const gone = new Set(this.#insides.keys());
    for (const shape of this.weather.shapes) {
      if (!shape.silhouette.revision) continue; // not placed in the world yet
      gone.delete(shape.silhouette);
      if (!this.#insides.has(shape.silhouette)) this.#insides.set(shape.silhouette, new InsideArt(this.root));
      this.#insides.get(shape.silhouette).update(shape, this.weather, alpha);
    }
    for (const silhouette of gone) {
      this.#insides.get(silhouette).dispose();
      this.#insides.delete(silhouette);
    }
  }

  reset() {
    for (const inside of this.#insides.values()) inside.dispose();
    this.#insides.clear();
  }
}
